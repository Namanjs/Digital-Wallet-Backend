import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { User } from "../models/user.models.js";
import { Transfer } from "../models/transfer.model.js";
import { TRANSFER_STATUS } from "../utils/constants.js";


const depositMoney = asyncHandler(async (req, res) => {
    const { money, idempotencyKey } = req.body;
    const amount = Number(money);

    if (!idempotencyKey) {
        throw new ApiError(400, "Idempotency Key required");
    }
    if (!amount || amount <= 0) {
        throw new ApiError(400, "Invalid amount");
    }

    const session = await mongoose.startSession();
    session.startTransaction({
        readConcern: { level: "snapshot" }, // guarantees isolation
        writeConcern: { w: "majority" } // guarantees durability, only works for cloud as it depends on more than 50% node storing that data(majority have 3 total nodes, 1 main and 2 secondary), if try to do this on local mongodb it will throw error
    });

    try {
        const transfer = await Transfer.create([{
            senderId: req.user._id, // Self-deposit 
            receiverId: req.user._id,
            amount: amount,
            status: TRANSFER_STATUS.SUCCESS,
            idempotencyKey: idempotencyKey
        }], { session });

        const updatedUser = await User.findByIdAndUpdate(
            req.user._id,
            {
                $inc: {
                    balance: amount,
                    accountVersion: 1
                }
            },
            {
                new: true,
                session // critical step
            }
        ).select("-password -refreshToken");

        await session.commitTransaction();

        return res.status(200).json(
            new ApiResponse(200, updatedUser, "Deposit successful")
        );

    } catch (error) {
        await session.abortTransaction();

        if (error.code === 11000) {
            throw new ApiError(409, "This transaction has already been processed.");
        }

        throw error;
    } finally {
        session.endSession();
    }
});

const transferMoney = asyncHandler(async (req, res) => {
    const { money, receiverId, idempotencyKey } = req.body;
    const amount = Number(money);

    if (!idempotencyKey) throw new ApiError(400, "Idempotency Key required");

    if (!amount || amount <= 0) throw new ApiError(400, "Invalid amount");

    if (!receiverId) throw new ApiError(400, "Receiver ID required");

    if (req.user._id.toString() === receiverId) {
        throw new ApiError(400, "Cannot transfer money to self");
    }

    const session = await mongoose.startSession();
    session.startTransaction({
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" }
    });

    try {
        const sender = await User.findOne({
            _id: req.user._id,
            balance: { $gte: amount }
        }).session(session);

        if (!sender) {
            throw new ApiError(400, "Insufficient balance or invalid account");
        }

        await User.findByIdAndUpdate(
            req.user._id,
            { $inc: { balance: -amount, accountVersion: 1 } },
            { session, new: true }
        );

        const receiver = await User.findByIdAndUpdate(
            receiverId,
            { $inc: { balance: amount, accountVersion: 1 } },
            { session, new: true }
        );

        if (!receiver) {
            throw new ApiError(404, "Receiver account not found");
        }

        await Transfer.create([{
            senderId: req.user._id,
            receiverId: receiverId,
            amount: amount,
            status: TRANSFER_STATUS.SUCCESS,
            idempotencyKey: idempotencyKey
        }], { session });

        await session.commitTransaction();

        return res.status(200).json(
            new ApiResponse(200, { senderBalance: sender.balance - amount }, "Transfer successful")
        );// here sender is the snapshot of the old state where the amount was not updated thus, we have to manually deduct the amount from it

    } catch (error) {
        await session.abortTransaction();

        if (error.code === 11000) {
            throw new ApiError(409, "This transaction has already been processed.");
        }

        throw error;
    } finally {
        session.endSession();
    }
});

const getTransactionHistory = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10 } = req.query;

    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const transfers = await Transfer.find({
        $or: [
            { senderId: req.user._id },
            { receiverId: req.user._id }
        ]
    })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .populate("senderId", "username email")   // instead of just showing some gibberish id we link it to the User document, the first argument is tells which filed contains the ID that needs to be looked up and the second argument is a security one, only calling the field we want instead of the whole document
        .populate("receiverId", "username email");

    const totalCount = await Transfer.countDocuments({ // we can't just use transfers.lenght cause then there is not point of skip and limit as there will forever be only 10 documents, countDocuments ignore skip & limit and give the exact number of documents
        $or: [
            { senderId: req.user._id },
            { receiverId: req.user._id }
        ]
    });

    return res.status(200).json(
        new ApiResponse(200, { transfers, totalCount, page: pageNumber }, "History fetched successfully")
    );
});

const getDashboardStats = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const stats = await Transfer.aggregate([
        {
            $match: {
                $or: [
                    { senderId: userId },
                    { receiverId: userId }
                ]
            }
        },
        {
            $facet: {
                totalMoney: [ // finding the total amount of money, both ways : received and sent
                    {
                        $group: {
                            _id: null,
                            sent: { //sent
                                $sum: {
                                    $cond: {
                                        if: { $eq: ["$senderId", userId] },
                                        then: "$amount",
                                        else: 0 // Syntax [ condition, true, false ]
                                    }
                                }
                            },

                            received: { // received
                                $sum: {
                                    $cond: [
                                        { $eq: ["$receiverId", userId] }, "$amount", 0
                                    ]
                                }
                            }
                        }
                    }
                ],

                lastFiveTransactions: [ // last 5 transactions
                    { $sort: { Created_At: -1 } },
                    { $limit: 5 },
                    {
                        $lookup: {
                            from: "users",
                            localField: "senderId",
                            foreignField: "_id",
                            as: "sender"
                        }
                    },
                    {
                        $lookup: {
                            from: "User",
                            localField: "receiverId",
                            foreignField: "_id",
                            as: "receiver"
                        }
                    },

                    { // curating the output
                        $project: {
                            amount: 1,
                            status: 1,
                            Created_At: 1,
                            senderId: 1,
                            type: { // checking whether the user sent or received
                                $cond: {
                                    if: { $eq: ["$senderId", userId] },
                                    then: "Debit",
                                    else: "Credit"
                                }
                            },

                            otherParty: {
                                $cond: {
                                    if: { $eq: ["$senderId", userId] },
                                    then: { $first: "$receiver" }, //$first grabs the very first element of the array returned by lookup
                                    else: { $first: "$sender" }
                                }
                            }
                        }
                    },

                    {
                        $project: {
                            "otherParty.password": 0,
                            "otherParty.refreshToken": 0,
                            "otherParty.balance": 0,
                            "otherParty.accountVersion": 0,
                            "otherParty.Created_At": 0,
                            "otherParty.Updated_At": 0,
                            "otherParty.__v": 0
                        }
                    }
                ]
            }
        }
    ]);

    const result = stats[0];

    const totalSent = result.totalMoney[0]?.sent || 0;
    const totalReceived = result.totalMoney[0]?.received || 0;

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                totalSent,
                totalReceived,
                currentBalance: req.user.balance,
                recentTransaction: result.lastFiveTransactions
            },
            "Dashboard stats fetched successfully"
        )
    );
});

export {
    depositMoney,
    transferMoney,
    getTransactionHistory,
    getDashboardStats
}