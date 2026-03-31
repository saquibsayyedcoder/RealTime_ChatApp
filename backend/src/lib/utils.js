// ✅ backend/lib/utils.js - PRODUCTION READY
import jwt from "jsonwebtoken";

export const generateToken = (userId, res) => {
  const token = jwt.sign(
    { userId }, 
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  // ✅ Production cookie config for cross-origin (Vercel → Render)
  const isProduction = process.env.NODE_ENV === "production";
  
  res.cookie("jwt", token, {
    httpOnly: true,  // Prevent XSS - JS can't read cookie
    secure: isProduction,  // HTTPS only in production
    sameSite: isProduction ? "none" : "lax",  // "none" allows cross-origin
    maxAge: 7 * 24 * 60 * 60 * 1000,  // 7 days in milliseconds
    path: "/",  // Cookie available site-wide
    domain: isProduction ? undefined : "localhost"  // Explicit for local dev
  });

  return token;
};