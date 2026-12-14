import mongoose ,{ Schema } from "mongoose";
import { TRANSFER_STATUS } from "../utils/constants.js";

const transferSchema = new Schema({
    senderId: {
        type: Schema.Types.ObjectId,
        ref: "User",
    },
    receiverId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 1
    },
    status: {
        type: String,
        enum: Object.values(TRANSFER_STATUS),
        default: TRANSFER_STATUS.PENDING
    },
    idempotencyKey: {
        type: Number,
        required: true
    }
},{
    timestamps: {
        createdAt: "Created_At",
        updatedAt: "Updated_At"
    }
})

transferSchema.index({ senderId: 1, idempotencyKey: 1 }, { unique: true });
transferSchema.index({ senderId: 1, Created_At: -1 });
transferSchema.index({ receiverId: 1, Updated_At: -1 });

export const Transfer = mongoose.model("Transfer", transferSchema)