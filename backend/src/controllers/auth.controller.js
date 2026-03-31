// ✅ backend/controllers/auth.controller.js - PRODUCTION READY
import { generateToken } from "../lib/utils.js";
import User from "../models/user.model.js";
import bcrypt from "bcryptjs";
import cloudinary from "../lib/cloudinary.js";

export const signup = async (req, res) => {
  const { fullName, email, password } = req.body;
  
  try {
    // ✅ Input validation
    if (!fullName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ 
        message: "All fields are required",
        code: "MISSING_FIELDS"
      });
    }

    if (fullName.trim().length < 3) {
      return res.status(400).json({ 
        message: "Full name must be at least 3 characters",
        code: "INVALID_NAME"
      });
    }

    // ✅ Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ 
        message: "Please provide a valid email address",
        code: "INVALID_EMAIL"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ 
        message: "Password must be at least 6 characters",
        code: "WEAK_PASSWORD"
      });
    }

    // ✅ Check for existing user
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ 
        message: "Email already registered",
        code: "EMAIL_EXISTS"
      });
    }

    // ✅ Hash password & create user
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new User({
      fullName: fullName.trim(),
      email: email.toLowerCase(),
      password: hashedPassword,
    });

    await newUser.save();
    
    // ✅ Generate token AFTER successful save
    generateToken(newUser._id, res);

    // ✅ Return user data (exclude password)
    res.status(201).json({
      _id: newUser._id,
      fullName: newUser.fullName,
      email: newUser.email,
      profilePic: newUser.profilePic,
    });

  } catch (error) {
    console.error("❌ Signup error:", error);
    
    // ✅ Handle specific MongoDB errors
    if (error.code === 11000) {
      return res.status(409).json({ 
        message: "Email already exists",
        code: "DUPLICATE_EMAIL"
      });
    }
    
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        message: messages.join(", "),
        code: "VALIDATION_ERROR"
      });
    }
    
    // ✅ Generic server error (don't leak details in production)
    res.status(500).json({ 
      message: "Registration failed. Please try again later.",
      code: "SERVER_ERROR"
    });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  
  try {
    if (!email || !password) {
      return res.status(400).json({ 
        message: "Email and password are required",
        code: "MISSING_CREDENTIALS"
      });
    }

    // ✅ Select +password to include it for comparison
    const user = await User.findOne({ email }).select("+password");
    
    if (!user) {
      // ✅ Generic message to prevent user enumeration
      return res.status(401).json({ 
        message: "Invalid email or password",
        code: "INVALID_CREDENTIALS"
      });
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(401).json({ 
        message: "Invalid email or password",
        code: "INVALID_CREDENTIALS"
      });
    }

    generateToken(user._id, res);

    res.status(200).json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePic: user.profilePic,
    });

  } catch (error) {
    console.error("❌ Login error:", error);
    res.status(500).json({ 
      message: "Login failed. Please try again later.",
      code: "SERVER_ERROR"
    });
  }
};

export const logout = (req, res) => {
  try {
    // ✅ Clear cookie with same settings as generation
    const isProduction = process.env.NODE_ENV === "production";
    
    res.clearCookie("jwt", {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "lax",
      path: "/",
      domain: isProduction ? undefined : "localhost"
    });
    
    res.status(200).json({ 
      message: "Logged out successfully",
      code: "LOGOUT_SUCCESS"
    });
  } catch (error) {
    console.error("❌ Logout error:", error);
    res.status(500).json({ 
      message: "Logout failed",
      code: "LOGOUT_ERROR"
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { profilePic } = req.body;
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({ 
        message: "Unauthorized - please login",
        code: "UNAUTHORIZED"
      });
    }

    if (!profilePic) {
      return res.status(400).json({ 
        message: "Profile image is required",
        code: "MISSING_IMAGE"
      });
    }

    // ✅ Validate image format (basic check)
    if (!profilePic.startsWith("image/")) {
      return res.status(400).json({ 
        message: "Invalid image format. Please upload a valid image file.",
        code: "INVALID_IMAGE_FORMAT"
      });
    }

    // ✅ Upload to Cloudinary with optimization
    const uploadResponse = await cloudinary.uploader.upload(profilePic, {
      folder: "chat_app_profiles",
      transformation: [
        { width: 400, height: 400, crop: "thumb", gravity: "face" },
        { quality: "auto:good" }  // Auto-compress for faster loading
      ],
      resource_type: "image"
    });

    // ✅ Update user with new profile pic
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { profilePic: uploadResponse.secure_url },
      { new: true, runValidators: true }
    ).select("-password");

    if (!updatedUser) {
      return res.status(404).json({ 
        message: "User not found",
        code: "USER_NOT_FOUND"
      });
    }

    res.status(200).json({
      user: updatedUser,
      message: "Profile updated successfully",
      code: "PROFILE_UPDATED"
    });

  } catch (error) {
    console.error("❌ Update profile error:", error);
    
    // ✅ Handle Cloudinary-specific errors
    if (error.name === "CloudinaryError" || error.http_code === 400) {
      return res.status(400).json({ 
        message: "Failed to upload image. Please try a smaller file or different format.",
        code: "UPLOAD_FAILED"
      });
    }
    
    // ✅ Handle payload too large (shouldn't happen with 10mb limit, but just in case)
    if (error.type === "entity.parse.failed" || error.status === 413) {
      return res.status(413).json({ 
        message: "Image file is too large. Please upload an image under 10MB.",
        code: "FILE_TOO_LARGE"
      });
    }
    
    res.status(500).json({ 
      message: "Failed to update profile. Please try again later.",
      code: "UPDATE_FAILED"
    });
  }
};

export const checkAuth = (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ 
        message: "Not authenticated",
        code: "UNAUTHORIZED"
      });
    }
    
    res.status(200).json({
      user: req.user,
      code: "AUTHENTICATED"
    });
  } catch (error) {
    console.error("❌ CheckAuth error:", error);
    res.status(500).json({ 
      message: "Failed to verify authentication",
      code: "AUTH_CHECK_FAILED"
    });
  }
};