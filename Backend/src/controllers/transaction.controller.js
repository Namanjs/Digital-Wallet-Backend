import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { User } from "../models/user.models.js";
import { Transfer } from "../models/transfer.model.js";
import { TRANSFER_STATUS } from "../utils/constants.js";


async function recordTransaction(user, body, receiverId) {
    const amount = Number(body.money);
    const { idempotencyKey } = body;
    if (!idempotencyKey || !Number.isSafeInteger(Number(idempotencyKey))) {
        throw new ApiError(400, "A numeric idempotency key is required");
    }
    if (!Number.isFinite(amount) || amount < 1) throw new ApiError(400, "Invalid amount");

    const deposit = receiverId === undefined;
    try {
        return await mongoose.connection.transaction(async (session) => {
            await Transfer.create([{
                senderId: user._id,
                receiverId: deposit ? user._id : receiverId,
                amount, idempotencyKey, status: TRANSFER_STATUS.SUCCESS
            }], { session });

            const filter = { _id: user._id };
            if (!deposit) filter.balance = { $gte: amount };
            const sender = await User.findOneAndUpdate(
                filter,
                { $inc: { balance: deposit ? amount : -amount, accountVersion: 1 } },
                { session, returnDocument: 'after' }
            ).select("-password -refreshToken");
            if (!sender) throw new ApiError(400, "Insufficient balance or invalid account");
            if (deposit) return sender;

            const receiver = await User.findByIdAndUpdate(
                receiverId,
                { $inc: { balance: amount, accountVersion: 1 } },
                { session }
            );
            if (!receiver) throw new ApiError(404, "Receiver account not found");
            return { senderBalance: sender.balance };
        }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
    } catch (error) {
        if (error.code === 11000) {
            throw new ApiError(409, "This transaction has already been processed.");
        }
        throw error;
    }
}

const depositMoney = asyncHandler(async (req, res) => {
    const user = await recordTransaction(req.user, req.body);
    return res.status(200).json(new ApiResponse(200, user, "Deposit successful"));
});

const transferMoney = asyncHandler(async (req, res) => {
    const { receiverId } = req.body;
    if (!mongoose.isObjectIdOrHexString(receiverId)) throw new ApiError(400, "Invalid receiver ID");
    if (req.user._id.equals(receiverId)) throw new ApiError(400, "Cannot transfer money to self");
    const result = await recordTransaction(req.user, req.body, receiverId);
    return res.status(200).json(new ApiResponse(200, result, "Transfer successful"));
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
        .sort({ Created_At: -1, _id: -1 })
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

    // A deposit has the same sender and receiver and counts only as a credit.
    const isDebit = { $ne: ["$receiverId", userId] };
    const stats = await Transfer.aggregate([
        {
            $match: {
                status: TRANSFER_STATUS.SUCCESS,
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
                                        if: isDebit,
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
                    { $sort: { Created_At: -1, _id: -1 } },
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
                            from: "users",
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
                                    if: isDebit,
                                    then: "Debit",
                                    else: "Credit"
                                }
                            },

                            otherParty: {
                                $cond: {
                                    if: isDebit,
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