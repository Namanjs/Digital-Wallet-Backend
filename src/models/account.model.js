import mongoose, { mongo, Schema } from "mongoose";

const accountSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    balance: {
        type: Number,
        required: true,
        default: 0,
        min: [0, "Balance cannot be negative"]
    }
},{
    timestamps: {
        createdAt: "Created_At",
        updatedAt: "Updated_At"
    }
})

accountSchema.methods.hasSufficientBalance = function (amount) {
    return this.balance >= amount;
}

export const Account = mongoose.model("Account", accountSchema)