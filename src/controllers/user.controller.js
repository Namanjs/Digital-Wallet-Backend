import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { User } from "../models/user.models.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";
import jwt from "jsonwebtoken";

const registerUser = asyncHandler(async (req, res) => {
    const { username, email, fullName, password } = req.body;

    const requiredFields = [username, email, password];
    const isAnyFieldMissing = requiredFields.some((field) => {
        return field === "";
    });

    if (isAnyFieldMissing) {
        throw new ApiError(401, "Required fields are missing");
    }

    const isDuplicate = await User.findOne({
        $or: [{ username }, { email }]
    })

    if (isDuplicate) {
        throw new ApiError(409, "User with same username or email already exist");
    }

    const avatarLocalPath = req.files?.avatar?.[0]?.path;

    let avatar;

    if (avatarLocalPath) {
        avatar = await uploadToCloudinary(avatarLocalPath);

        if (!avatar) {
            throw new ApiError(500, "Something went wrong while uploading the avatar file")
        }
    }

    const user = await User.create({
        username: username.toLowerCase(),
        email: email,
        fullName: fullName,
        password: password,
        avatar: avatar?.url
    });

    const createdUser = await User.findById(user._id).select("-password -refreshToken")

    if (!createdUser) {
        throw new ApiError(500, "Something went wrong while creating user")
    }

    return res.status(201).json(
        new ApiResponse(201, createdUser, "User successfully created")
    )
})

const loginUser = asyncHandler(async (req, res) => {
    const { username, email, password } = req.body;

    if ((!username && !email) || !password) {
        throw new ApiError(401, "Login credentials are required")
    }

    const user = await User.findOne({
        $or: [{ username }, { email }]
    })

    if (!user) {
        throw new ApiError(401, "User does not exist")
    }

    const isPasswordValid = await user.isPasswordCorrect(password);

    if (!isPasswordValid) {
        throw new ApiError(401, "Password is invalid")
    }

    const access_Token = await user.generateAccessToken();

    const refresh_Token = await user.generateRefreshToken();

    if (!access_Token || !refresh_Token) {
        throw new ApiError(500, "Something went wrong while generating access and refresh token")
    }

    user.refreshToken = refresh_Token;

    await user.save({ validateBeforeSave: false });

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");

    const options = {
        httpOnly: true, //Frontend js cannot read this(for security)
        secure: true // only over HTTPS
    }

    return res
        .status(200)
        .cookie("accessToken", access_Token, options)
        .cookie("refreshToken", refresh_Token, options)
        .json(
            new ApiResponse(
                200,
                {
                    user: loggedInUser,
                    access_Token,
                    refresh_Token
                },
                "User logged in Successfully"
            )
        )
})

const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $unset: {
                refreshToken: 1
            }
        },
        { new: true }
    )

    const options = {
        httpOnly: true,
        secure: true
    }

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(
            new ApiResponse(200, "User logged out")
        )
})

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if (!incomingRefreshToken) {
        throw new ApiError(401, "Unauthorized request");
    }

    try {
        const decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);
        
        const user = await User.findById(decodedToken?._id);

        if (!user) {
            throw new ApiError(401, "Invalid refresh token");
        }

        if (incomingRefreshToken !== user.refreshToken) {
            throw new ApiError(401, "Refresh token is expired or used");
        }

        const options = {
            httpOnly: true,
            secure: true 
        };

        const access_Token = await user.generateAccessToken();
        const newRefreshToken = await user.generateRefreshToken();

        user.refreshToken = newRefreshToken;
        await user.save({ validateBeforeSave: false });

        return res
            .status(200)
            .cookie("accessToken", access_Token, options)
            .cookie("refreshToken", newRefreshToken, options)
            .json(
                new ApiResponse(
                    200,
                    { 
                        accessToken: access_Token,
                        refreshToken: newRefreshToken 
                    },
                    "Access token refreshed"
                )
            );
            
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid refresh token");
    }
});

export {
    registerUser,
    loginUser,
    logoutUser,
    refreshAccessToken
}