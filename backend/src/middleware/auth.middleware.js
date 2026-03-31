// ✅ backend/middleware/auth.middleware.js - PRODUCTION READY
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

export const protectRoute = async (req, res, next) => {
  try {
    const token = req.cookies?.jwt;

    if (!token) {
      return res.status(401).json({ 
        message: "Unauthorized - No token provided. Please login.",
        code: "NO_TOKEN"
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded?.userId) {
      return res.status(401).json({ 
        message: "Unauthorized - Invalid token format",
        code: "INVALID_TOKEN_FORMAT"
      });
    }

    // ✅ Fetch fresh user data (excludes password)
    const user = await User.findById(decoded.userId).select("-password");

    if (!user) {
      // ✅ Token is valid but user was deleted - clear cookie
      res.clearCookie("jwt");
      return res.status(401).json({ 
        message: "Unauthorized - User account not found",
        code: "USER_NOT_FOUND"
      });
    }

    // ✅ Attach user to request for downstream handlers
    req.user = user;
    next();
    
  } catch (error) {
    console.error("🔐 Auth middleware error:", error);
    
    // ✅ Handle specific JWT errors
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ 
        message: "Unauthorized - Invalid token",
        code: "INVALID_TOKEN"
      });
    }
    
    if (error.name === "TokenExpiredError") {
      // ✅ Clear expired token cookie
      const isProduction = process.env.NODE_ENV === "production";
      res.clearCookie("jwt", {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        path: "/"
      });
      
      return res.status(401).json({ 
        message: "Session expired. Please login again.",
        code: "TOKEN_EXPIRED"
      });
    }
    
    // ✅ Generic error (don't leak stack in production)
    res.status(500).json({ 
      message: "Authentication failed. Please try again.",
      code: "AUTH_ERROR"
    });
  }
};