import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { User } from "../models/user.models.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";

const registerUser = asyncHandler(async (req, res) => {
    const { username, email, fullName, password } = req.body;

    const requiredFields = [username, email, password];
    const isAnyFieldMissing = requiredFields.some((field) => {
        return field === "";
    });

    if (isAnyFieldMissing) {
        throw new ApiError(400, "Required fields are missing");
    }

    const isDuplicate = await User.findOne({
        $or: [{ username }, { email }]
    })

    if (isDuplicate) {
        throw new ApiError(409, "User with same username or email already exist");
    }

    const avatarLocalPath = req.files?.avatar[0]?.path;

    let avatar;

    if (avatarLocalPath) {
        avatar = await uploadToCloudinary(avatarLocalPath);

        if (!avatar) {
            throw new ApiError(500, "Something went wrong while the avatar file")
        }
    }

    const user = await User.create({
        username: username.toLowerCase(),
        email: email,
        fullName: fullName,
        password: password,
        avatar: avatar.url
    });

    const createdUser = await User.findById(user._id).select("-password -refreshToken")

    if (!createdUser) {
        throw new ApiError(500, "Something went wrong while creating user")
    }

    return res.status(201).json(
        new ApiResponse(201, createdUser, "User successfully created")
    )
})

export { registerUser }