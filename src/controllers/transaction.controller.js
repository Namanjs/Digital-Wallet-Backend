import mongoose, { startSession } from "mongoose";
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
    session.startTransaction();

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
                $inc: { balance: amount } 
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
    session.startTransaction();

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
            { $inc: { balance: -amount } },
            { session, new: true }
        );

        const receiver = await User.findByIdAndUpdate(
            receiverId,
            { $inc: { balance: amount } },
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

export {
    depositMoney,
    transferMoney
}