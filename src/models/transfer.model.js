import { Schema } from "mongoose";
import { TRANSFER_STATUS } from "../utils/constants";

const transferSchema = new Schema({
    senderId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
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
    }
},{
    timestamps: {
        createdAt: "Created_At",
        updatedAt: "Updated_At"
    }
})

export const Transfer = mongoose.model("Transfer", transferSchema)