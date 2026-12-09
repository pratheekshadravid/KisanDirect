import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, BadgeCheck, Check, ChevronDown, CircleHelp, Clock3, Coins,
  ImagePlus, Leaf, LocateFixed, MapPin, Menu, MessageCircle, Mic2, Send, ShieldCheck, Sparkles,
  ShoppingBasket, Sprout, Star, TrendingDown, UserRound, UsersRound, X, Zap,
} from "lucide-react";
import Workspace from "./Workspace.jsx";
import Localized from "./Localization.jsx";
import api, { clearSession, readSession, saveSession } from "./api.js";
import {
  generateStrongSignupPassword,
  normalizeSignupName,
  validateSignupName,
  validateSignupPassword,
} from "../shared/signupValidation.js";

const translations = {
  en: {
    tagline: "Farm-to-Home Direct Marketplace", help: "How It Helps", prices: "Live Market Prices", about: "About Us", contact: "Contact & Support",
    location: "Enable Location", located: "Bengaluru Rural, Karnataka", login: "Login", signup: "Sign Up", customer: "Customer", farmer: "Farmer",
    buyer: "Buyer", seller: "Seller", heroEyebrow: "A fairer food system starts here", heroTitle: "Good food. Fair prices. A better deal for everyone.", heroText: "We bring farmers and families closer. Farmers earn what their harvest is worth, and you get fresh, traceable produce straight from the people who grow it.",
    joinFarmer: "I'm a farmer", shopProduce: "Explore fresh produce", noMiddlemen: "Middleman commission", farmDoor: "Farm-to-door", priceClarity: "Price transparency",
    locationHint: "Turn on location to discover the freshest harvests from farms closest to you.", authTitle: "Your farm-to-home journey", authSub: "Join a community growing a fairer food future.", name: "Full name", realNameHint: "Use your real name to avoid having your order rejected.", email: "Email address", age: "Age",
    phone: "Phone number", sendOtp: "Send OTP", verifyOtp: "Verify OTP", password: "Password", allowLocation: "Allow location access to match me with nearby farms and buyers",
    address: "Default delivery address", pincode: "Pincode", categories: "Preferred produce categories", farmName: "Farm name", village: "Village / district", farmSize: "Farm size (acres)", crops: "Primary crops grown",
    loginWithPhone: "Phone + password", loginWithEmail: "Email + OTP", emailLogin: "Email + OTP", ageError: "You must be 18 or older to create an account.", emailVerifyRequired: "Verify your email with the 6-digit code to continue.", locationDenied: "Location access wasn't granted. You can enable it in your browser settings.", otpSent: "Verification code sent.", otpVerified: "Email verified",
    createAccount: "Create my account", welcomeBack: "Welcome back", continue: "Continue", forgotPassword: "Forgot password?", resetPassword: "Reset your password", resetEmailInstructions: "Enter the email address you used to create your account.", resetPasswordInstructions: "Choose a new password with at least 8 characters.", newPassword: "New password", confirmPassword: "Confirm new password", sendResetLink: "Send reset link", changePassword: "Change password", passwordsDontMatch: "The passwords do not match.", backToLogin: "Back to login", marketTitle: "A better price, on both sides of the basket.", marketSub: "See what the market charges, what farmers earn, and how much you save by buying direct.", search: "Search produce or farmer…", all: "All",
    vegetables: "Vegetables", fruits: "Fruits", grains: "Grains", dairy: "Dairy & Honey", product: "Crop / product", nearest: "Nearest farmer", marketPrice: "Market price", directPrice: "Farmer price", savings: "You save", buy: "Buy direct",
    helpTitle: "Good for the people who grow. Better for the people who eat.", helpSub: "A shorter supply chain means more value stays where it belongs.", forFarmers: "For farmers", forCustomers: "For customers", fairPricing: "Fair, transparent pricing", zeroMiddlemen: "Zero middlemen", aiListing: "AI-powered listing help", harvestFresh: "Know when it was harvested", lowerPrices: "Fresh food for less", localDiscovery: "Discover farms in your community",
    aboutTitle: "The people behind your produce.", aboutSub: "We're building the most trusted bridge between local farms and the homes they feed.", ourMission: "Our mission", missionText: "Kisan Direct exists to make food commerce fair, transparent, and local. By giving farmers simple digital tools and customers a direct line to their food, we’re growing a future where the people who grow our food thrive.", community: "Community first", transparent: "Radical transparency", local: "Locally rooted",
    contactTitle: "Real people, ready to help.", contactSub: "Questions about an order, listing, or your account? We're one call or message away.", helpline: "Helpline", supportEmail: "Support email", supportHours: "Regional support hours", reportTitle: "Report an issue", reportSub: "Tell our team what went wrong and we’ll help make it right.", yourRole: "I am a", issueCategory: "Issue category", description: "Tell us a little more", submitIssue: "Send to support", chooseIssue: "Choose an issue", otpIssue: "OTP / Login Issue", locationIssue: "Location Access", priceIssue: "Pricing Discrepancy", paymentIssue: "Payment / Order Trouble", other: "Other",
    chatTitle: "Kisan Direct AI Assistant", askCustomer: "Ask as Customer", askFarmer: "Ask as Farmer", chatWelcome: "Namaste! I'm here to help you find fresh local food or grow your farm business. What can I help with?", chatPlaceholder: "Ask me anything…", online: "Online • Here to help",
    locationModalTitle: "Find your closest farms", locationModalText: "Allow Kisan Direct to use your location to prioritize nearby farmers and show more accurate delivery options. Your location is only used to personalize your experience.", locationPreview: "Nearby farms are prioritized after you allow access.", useLocation: "Allow location access", notNow: "Not now",
  },
  kn: {
    tagline: "ರೈತನಿಂದ ಮನೆಗೆ ನೇರ ಮಾರುಕಟ್ಟೆ", help: "ಇದು ಹೇಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ", prices: "ಇಂದಿನ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ", about: "ನಮ್ಮ ಬಗ್ಗೆ", contact: "ಸಂಪರ್ಕ ಮತ್ತು ಸಹಾಯ",
    location: "ಸ್ಥಳ ಸಕ್ರಿಯಗೊಳಿಸಿ", located: "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ, ಕರ್ನಾಟಕ", login: "ಲಾಗಿನ್", signup: "ಸೈನ್ ಅಪ್", customer: "ಗ್ರಾಹಕ", farmer: "ರೈತ",
    buyer: "ಖರೀದಿದಾರ", seller: "ಮಾರಾಟಗಾರ", heroEyebrow: "ನ್ಯಾಯಯುತ ಆಹಾರ ವ್ಯವಸ್ಥೆ ಇಲ್ಲಿಂದ ಆರಂಭ", heroTitle: "ಉತ್ತಮ ಆಹಾರ. ನ್ಯಾಯಯುತ ಬೆಲೆ. ಎಲ್ಲರಿಗೂ ಉತ್ತಮ.", heroText: "ರೈತರು ಮತ್ತು ಕುಟುಂಬಗಳನ್ನು ಹತ್ತಿರ ತರುತ್ತೇವೆ. ರೈತರಿಗೆ ತಮ್ಮ ಬೆಳೆಗೆ ನ್ಯಾಯಯುತ ಬೆಲೆ, ನಿಮಗೆ ಬೆಳೆದವರಿಂದಲೇ ತಾಜಾ ಉತ್ಪನ್ನ.",
    joinFarmer: "ನಾನು ರೈತ", shopProduce: "ತಾಜಾ ಉತ್ಪನ್ನ ನೋಡಿ", noMiddlemen: "ಮಧ್ಯವರ್ತಿ ಕಮಿಷನ್", farmDoor: "ಮನೆಯ ಬಾಗಿಲಿಗೆ", priceClarity: "ಬೆಲೆ ಪಾರದರ್ಶಕತೆ",
    locationHint: "ನಿಮ್ಮ ಹತ್ತಿರದ ತಾಜಾ ಫಸಲನ್ನು ನೋಡಲು ಸ್ಥಳ ಸಕ್ರಿಯಗೊಳಿಸಿ.", authTitle: "ನಿಮ್ಮ ಹೊಲದಿಂದ ಮನೆಗೆ ಪ್ರಯಾಣ", authSub: "ನ್ಯಾಯಯುತ ಆಹಾರ ಭವಿಷ್ಯಕ್ಕಾಗಿ ನಮ್ಮೊಂದಿಗೆ ಸೇರಿ.", name: "ಪೂರ್ಣ ಹೆಸರು", realNameHint: "ಆರ್ಡರ್ ತಿರಸ್ಕರಿಸದಂತೆ ನಿಮ್ಮ ನಿಜವಾದ ಹೆಸರನ್ನು ಬಳಸಿ.", email: "ಇಮೇಲ್ ವಿಳಾಸ", age: "ವಯಸ್ಸು",
    phone: "ದೂರವಾಣಿ ಸಂಖ್ಯೆ", sendOtp: "OTP ಕಳುಹಿಸಿ", verifyOtp: "OTP ಪರಿಶೀಲಿಸಿ", password: "ಪಾಸ್‌ವರ್ಡ್", allowLocation: "ಹತ್ತಿರದ ರೈತರು ಮತ್ತು ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಲು ಸ್ಥಳ ಅನುಮತಿಸಿ",
    address: "ಪೂರ್ವನಿಯೋಜಿತ ವಿತರಣಾ ವಿಳಾಸ", pincode: "ಪಿನ್‌ಕೋಡ್", categories: "ಆದ್ಯತೆಯ ಉತ್ಪನ್ನಗಳು", farmName: "ಹೊಲದ ಹೆಸರು", village: "ಗ್ರಾಮ / ಜಿಲ್ಲೆ", farmSize: "ಹೊಲದ ವಿಸ್ತೀರ್ಣ (ಎಕರೆ)", crops: "ಬೆಳೆಯುವ ಪ್ರಮುಖ ಬೆಳೆಗಳು",
    loginWithPhone: "ದೂರವಾಣಿ + ಪಾಸ್‌ವರ್ಡ್", loginWithEmail: "ಇಮೇಲ್ + OTP", emailLogin: "ಇಮೇಲ್ + OTP", ageError: "ಖಾತೆ ತೆರೆಯಲು ನಿಮ್ಮ ವಯಸ್ಸು 18 ಅಥವಾ ಹೆಚ್ಚು ಇರಬೇಕು.", emailVerifyRequired: "ಮುಂದುವರಿಯಲು 6 ಅಂಕಿಯ ಕೋಡ್ ಮೂಲಕ ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ.", locationDenied: "ಸ್ಥಳ ಅನುಮತಿ ಸಿಕ್ಕಿಲ್ಲ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ ಸಕ್ರಿಯಗೊಳಿಸಿ.", otpSent: "ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ.", otpVerified: "ಇಮೇಲ್ ಪರಿಶೀಲಿಸಲಾಗಿದೆ",
    createAccount: "ಖಾತೆ ತೆರೆಯಿರಿ", welcomeBack: "ಮತ್ತೆ ಸ್ವಾಗತ", continue: "ಮುಂದುವರಿಯಿರಿ", forgotPassword: "ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರಾ?", resetPassword: "ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ", resetEmailInstructions: "ಖಾತೆ ರಚಿಸಲು ಬಳಸಿದ ಇಮೇಲ್ ವಿಳಾಸವನ್ನು ನಮೂದಿಸಿ.", resetPasswordInstructions: "ಕನಿಷ್ಠ 8 ಅಕ್ಷರಗಳ ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಆಯ್ಕೆಮಾಡಿ.", newPassword: "ಹೊಸ ಪಾಸ್‌ವರ್ಡ್", confirmPassword: "ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ", sendResetLink: "ರೀಸೆಟ್ ಲಿಂಕ್ ಕಳುಹಿಸಿ", changePassword: "ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಿ", passwordsDontMatch: "ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ.", backToLogin: "ಲಾಗಿನ್‌ಗೆ ಹಿಂತಿರುಗಿ", marketTitle: "ಬುಟ್ಟಿಯ ಎರಡೂ ಬದಿಗಳಿಗೆ ಉತ್ತಮ ಬೆಲೆ.", marketSub: "ಮಾರುಕಟ್ಟೆ ಬೆಲೆ, ರೈತರ ಆದಾಯ ಮತ್ತು ನೇರ ಖರೀದಿಯ ಉಳಿತಾಯ ನೋಡಿ.", search: "ಉತ್ಪನ್ನ ಅಥವಾ ರೈತರನ್ನು ಹುಡುಕಿ…", all: "ಎಲ್ಲಾ",
    vegetables: "ತರಕಾರಿಗಳು", fruits: "ಹಣ್ಣುಗಳು", grains: "ಧಾನ್ಯಗಳು", dairy: "ಹೈನುಗಾರಿಕೆ ಮತ್ತು ಜೇನು", product: "ಬೆಳೆ / ಉತ್ಪನ್ನ", nearest: "ಹತ್ತಿರದ ರೈತ", marketPrice: "ಮಾರುಕಟ್ಟೆ ಬೆಲೆ", directPrice: "ರೈತರ ಬೆಲೆ", savings: "ಉಳಿತಾಯ", buy: "ನೇರವಾಗಿ ಖರೀದಿಸಿ",
    helpTitle: "ಬೆಳೆಯುವವರಿಗೆ ಒಳ್ಳೆಯದು. ತಿನ್ನುವವರಿಗೆ ಇನ್ನೂ ಉತ್ತಮ.", helpSub: "ಸರಳ ಪೂರೈಕೆ ಸರಪಳಿ ಹೆಚ್ಚಿನ ಮೌಲ್ಯವನ್ನು ರೈತರಲ್ಲಿ ಉಳಿಸುತ್ತದೆ.", forFarmers: "ರೈತರಿಗಾಗಿ", forCustomers: "ಗ್ರಾಹಕರಿಗಾಗಿ", fairPricing: "ನ್ಯಾಯಯುತ, ಪಾರದರ್ಶಕ ಬೆಲೆ", zeroMiddlemen: "ಮಧ್ಯವರ್ತಿಗಳಿಲ್ಲ", aiListing: "AI ಪಟ್ಟಿಯ ಸಹಾಯ", harvestFresh: "ಕೊಯ್ಲಿನ ದಿನಾಂಕ ತಿಳಿಯಿರಿ", lowerPrices: "ಕಡಿಮೆ ಬೆಲೆಯ ತಾಜಾ ಆಹಾರ", localDiscovery: "ಸ್ಥಳೀಯ ಹೊಲಗಳನ್ನು ಕಂಡುಹಿಡಿಯಿರಿ",
    aboutTitle: "ನಿಮ್ಮ ಆಹಾರದ ಹಿಂದಿರುವ ಜನರು.", aboutSub: "ಸ್ಥಳೀಯ ಹೊಲಗಳು ಮತ್ತು ಅವುಗಳಿಗೆ ಅವಲಂಬಿತ ಮನೆಗಳ ನಡುವೆ ನಂಬಿಕೆಯ ಸೇತುವೆ ನಿರ್ಮಿಸುತ್ತಿದ್ದೇವೆ.", ourMission: "ನಮ್ಮ ಧ್ಯೇಯ", missionText: "ಆಹಾರ ವ್ಯಾಪಾರವನ್ನು ನ್ಯಾಯಯುತ, ಪಾರದರ್ಶಕ ಮತ್ತು ಸ್ಥಳೀಯವಾಗಿಸುವುದು ಕಿಸಾನ್ ಡೈರೆಕ್ಟ್‌ನ ಉದ್ದೇಶ. ರೈತರಿಗೆ ಡಿಜಿಟಲ್ ಸಾಧನ, ಗ್ರಾಹಕರಿಗೆ ನೇರ ಸಂಪರ್ಕ ನೀಡಿ ಸಮೃದ್ಧ ಭವಿಷ್ಯ ನಿರ್ಮಿಸುತ್ತೇವೆ.", community: "ಸಮುದಾಯವೇ ಮೊದಲು", transparent: "ಸಂಪೂರ್ಣ ಪಾರದರ್ಶಕತೆ", local: "ಸ್ಥಳೀಯವಾಗಿ ಬೇರೂರಿದೆ",
    contactTitle: "ಸಹಾಯಕ್ಕೆ ನಮ್ಮ ತಂಡ ಸಿದ್ಧವಾಗಿದೆ.", contactSub: "ಆರ್ಡರ್, ಪಟ್ಟಿ ಅಥವಾ ಖಾತೆಯ ಬಗ್ಗೆ ಪ್ರಶ್ನೆಗಳಿವೆಯೇ? ಕರೆ ಅಥವಾ ಸಂದೇಶ ಮಾಡಿ.", helpline: "ಸಹಾಯವಾಣಿ", supportEmail: "ಸಹಾಯ ಇಮೇಲ್", supportHours: "ಪ್ರಾದೇಶಿಕ ಸಹಾಯ ಸಮಯ", reportTitle: "ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ", reportSub: "ಏನು ತಪ್ಪಾಗಿದೆ ಎಂದು ತಿಳಿಸಿ, ನಾವು ಸಹಾಯ ಮಾಡುತ್ತೇವೆ.", yourRole: "ನಾನು", issueCategory: "ಸಮಸ್ಯೆಯ ವಿಧ", description: "ವಿವರಿಸಿ", submitIssue: "ಸಹಾಯಕ್ಕೆ ಕಳುಹಿಸಿ", chooseIssue: "ಸಮಸ್ಯೆ ಆಯ್ಕೆಮಾಡಿ", otpIssue: "OTP / ಲಾಗಿನ್ ಸಮಸ್ಯೆ", locationIssue: "ಸ್ಥಳ ಪ್ರವೇಶ", priceIssue: "ಬೆಲೆ ವ್ಯತ್ಯಾಸ", paymentIssue: "ಪಾವತಿ / ಆರ್ಡರ್ ಸಮಸ್ಯೆ", other: "ಇತರೆ",
    chatTitle: "ಕಿಸಾನ್ ಡೈರೆಕ್ಟ್ AI ಸಹಾಯಕ", askCustomer: "ಗ್ರಾಹಕರಾಗಿ ಕೇಳಿ", askFarmer: "ರೈತರಾಗಿ ಕೇಳಿ", chatWelcome: "ನಮಸ್ಕಾರ! ತಾಜಾ ಸ್ಥಳೀಯ ಆಹಾರ ಹುಡುಕಲು ಅಥವಾ ನಿಮ್ಮ ಕೃಷಿ ವ್ಯವಹಾರ ಬೆಳೆಸಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ಏನು ಸಹಾಯ ಬೇಕು?", chatPlaceholder: "ಏನನ್ನಾದರೂ ಕೇಳಿ…", online: "ಆನ್‌ಲೈನ್ • ಸಹಾಯಕ್ಕೆ ಸಿದ್ಧ",
    locationModalTitle: "ನಿಮ್ಮ ಹತ್ತಿರದ ಹೊಲಗಳನ್ನು ಹುಡುಕಿ", locationModalText: "ಹತ್ತಿರದ ರೈತರಿಗೆ ಆದ್ಯತೆ ಮತ್ತು ನಿಖರ ವಿತರಣಾ ಮಾಹಿತಿ ನೀಡಲು ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಬಳಸಲು ಅನುಮತಿಸಿ.", locationPreview: "ಅನುಮತಿ ನೀಡಿದ ನಂತರ ಹತ್ತಿರದ ಹೊಲಗಳಿಗೆ ಆದ್ಯತೆ ಸಿಗುತ್ತದೆ.", useLocation: "ಸ್ಥಳ ಅನುಮತಿಸಿ", notNow: "ಈಗ ಬೇಡ",
  },
  hi: {
    tagline: "खेत से घर तक सीधा बाज़ार", help: "यह कैसे मदद करता है", prices: "आज के बाज़ार भाव", about: "हमारे बारे में", contact: "संपर्क और सहायता",
    location: "लोकेशन चालू करें", located: "बेंगलुरु ग्रामीण, कर्नाटक", login: "लॉग इन", signup: "साइन अप", customer: "ग्राहक", farmer: "किसान",
    buyer: "खरीदार", seller: "विक्रेता", heroEyebrow: "बेहतर खाद्य व्यवस्था की शुरुआत यहीं", heroTitle: "अच्छा खाना। सही दाम। सबके लिए बेहतर।", heroText: "हम किसानों और परिवारों को करीब लाते हैं। किसानों को उनकी फसल का सही दाम और आपको उगाने वालों से ताज़ा, भरोसेमंद उपज मिलती है।",
    joinFarmer: "मैं किसान हूँ", shopProduce: "ताज़ी उपज देखें", noMiddlemen: "बिचौलिया कमीशन", farmDoor: "खेत से घर तक", priceClarity: "कीमत में पारदर्शिता",
    locationHint: "अपने पास के खेतों से ताज़ी उपज देखने के लिए लोकेशन चालू करें।", authTitle: "खेत से घर तक का आपका सफ़र", authSub: "बेहतर और निष्पक्ष खाद्य भविष्य से जुड़ें।", name: "पूरा नाम", realNameHint: "ऑर्डर अस्वीकार होने से बचाने के लिए अपना असली नाम लिखें।", email: "ईमेल पता", age: "उम्र",
    phone: "फ़ोन नंबर", sendOtp: "OTP भेजें", verifyOtp: "OTP सत्यापित करें", password: "पासवर्ड", allowLocation: "पास के किसानों और खरीदारों से जुड़ने के लिए लोकेशन की अनुमति दें",
    address: "डिफ़ॉल्ट डिलीवरी पता", pincode: "पिनकोड", categories: "पसंदीदा उपज श्रेणियाँ", farmName: "खेत का नाम", village: "गाँव / ज़िला", farmSize: "खेत का आकार (एकड़)", crops: "मुख्य फ़सलें",
    loginWithPhone: "फ़ोन + पासवर्ड", loginWithEmail: "ईमेल + OTP", emailLogin: "ईमेल + OTP", ageError: "खाता बनाने के लिए आपकी उम्र 18 या उससे अधिक होनी चाहिए।", emailVerifyRequired: "आगे बढ़ने के लिए 6 अंकों के कोड से ईमेल सत्यापित करें।", locationDenied: "लोकेशन की अनुमति नहीं मिली। इसे ब्राउज़र सेटिंग में चालू करें।", otpSent: "सत्यापन कोड भेजा गया।", otpVerified: "ईमेल सत्यापित",
    createAccount: "मेरा खाता बनाएँ", welcomeBack: "वापस स्वागत है", continue: "आगे बढ़ें", forgotPassword: "पासवर्ड भूल गए?", resetPassword: "अपना पासवर्ड रीसेट करें", resetEmailInstructions: "खाता बनाते समय इस्तेमाल किया गया ईमेल पता दर्ज करें।", resetPasswordInstructions: "कम से कम 8 अक्षरों का नया पासवर्ड चुनें।", newPassword: "नया पासवर्ड", confirmPassword: "नए पासवर्ड की पुष्टि करें", sendResetLink: "रीसेट लिंक भेजें", changePassword: "पासवर्ड बदलें", passwordsDontMatch: "दोनों पासवर्ड मेल नहीं खाते।", backToLogin: "लॉगिन पर वापस जाएँ", marketTitle: "टोकरी के दोनों तरफ़ बेहतर दाम।", marketSub: "बाज़ार का भाव, किसानों की कमाई और सीधे खरीदने पर आपकी बचत देखें।", search: "उपज या किसान खोजें…", all: "सभी",
    vegetables: "सब्ज़ियाँ", fruits: "फल", grains: "अनाज", dairy: "डेयरी और शहद", product: "फ़सल / उत्पाद", nearest: "नज़दीकी किसान", marketPrice: "बाज़ार भाव", directPrice: "किसान का भाव", savings: "आपकी बचत", buy: "सीधे खरीदें",
    helpTitle: "उगाने वालों के लिए अच्छा। खाने वालों के लिए बेहतर।", helpSub: "छोटी सप्लाई चेन से ज़्यादा कमाई सही लोगों तक पहुँचती है।", forFarmers: "किसानों के लिए", forCustomers: "ग्राहकों के लिए", fairPricing: "निष्पक्ष, पारदर्शी दाम", zeroMiddlemen: "कोई बिचौलिया नहीं", aiListing: "AI लिस्टिंग में मदद", harvestFresh: "कटाई की तारीख जानें", lowerPrices: "कम दाम में ताज़ा खाना", localDiscovery: "पास के खेत खोजें",
    aboutTitle: "आपकी उपज के पीछे के लोग।", aboutSub: "हम स्थानीय खेतों और उन्हें पोषण देने वाले घरों के बीच भरोसे का पुल बना रहे हैं।", ourMission: "हमारा मिशन", missionText: "किसान डायरेक्ट का लक्ष्य खाद्य व्यापार को निष्पक्ष, पारदर्शी और स्थानीय बनाना है। किसानों को डिजिटल साधन और ग्राहकों को सीधा जुड़ाव देकर हम एक बेहतर भविष्य बना रहे हैं।", community: "समुदाय सबसे पहले", transparent: "पूरी पारदर्शिता", local: "स्थानीय जड़ों से जुड़ा",
    contactTitle: "मदद के लिए हमारी टीम तैयार है।", contactSub: "ऑर्डर, लिस्टिंग या खाते से जुड़ा सवाल? हमें कॉल या संदेश करें।", helpline: "हेल्पलाइन", supportEmail: "सहायता ईमेल", supportHours: "क्षेत्रीय सहायता समय", reportTitle: "समस्या बताएँ", reportSub: "क्या हुआ, हमें बताएँ और हम इसे ठीक करने में मदद करेंगे।", yourRole: "मैं हूँ", issueCategory: "समस्या का प्रकार", description: "थोड़ा और बताएँ", submitIssue: "सहायता को भेजें", chooseIssue: "समस्या चुनें", otpIssue: "OTP / लॉगिन समस्या", locationIssue: "लोकेशन की अनुमति", priceIssue: "कीमत में अंतर", paymentIssue: "भुगतान / ऑर्डर समस्या", other: "अन्य",
    chatTitle: "किसान डायरेक्ट AI सहायक", askCustomer: "ग्राहक के रूप में पूछें", askFarmer: "किसान के रूप में पूछें", chatWelcome: "नमस्ते! ताज़ा स्थानीय खाना ढूँढने या खेती का कारोबार बढ़ाने में मदद करूँगा। बताइए, क्या मदद चाहिए?", chatPlaceholder: "कुछ भी पूछें…", online: "ऑनलाइन • मदद के लिए तैयार",
    locationModalTitle: "अपने पास के खेत खोजें", locationModalText: "पास के किसानों को प्राथमिकता और डिलीवरी के बेहतर विकल्प दिखाने के लिए लोकेशन की अनुमति दें।", locationPreview: "अनुमति देने के बाद पास के खेतों को प्राथमिकता मिलेगी।", useLocation: "लोकेशन की अनुमति दें", notNow: "अभी नहीं",
  },
};

const snapshotImages = {
  tomato: "photo-1546094096-0df4bcaaa337", wheat: "photo-1574323347407-f5e1ad6d020b",
  rice: "photo-1586201375761-83865001e31c", onion: "photo-1508747703725-719777637510",
  potato: "photo-1518977676601-b53f82aba655", apple: "photo-1560806887-1e4cd0b6cbd6",
  spinach: "photo-1576045057995-568f588f82fb", grape: "photo-1537640538966-79f369143f8f",
};

const snapshotImageUrl = (image) => {
  if (!image) return "";
  if (/^(https?:\/\/|data:image\/)/i.test(image)) return image;
  return `https://images.unsplash.com/${image}?auto=format&fit=crop&w=720&q=80`;
};

function ProductImage({ image, fallbackImage, alt, icon }) {
  const [failedSourceCount, setFailedSourceCount] = useState(0);
  const sources = [...new Set([snapshotImageUrl(image), snapshotImageUrl(fallbackImage)].filter(Boolean))];
  const source = sources[failedSourceCount];

  useEffect(() => {
    setFailedSourceCount(0);
  }, [image, fallbackImage]);

  return <div className="relative h-36 bg-emerald-50">
    {source
      ? <img src={source} alt={alt} loading="lazy" onError={() => setFailedSourceCount((count) => count + 1)} className="h-full w-full object-cover" />
      : <div aria-hidden="true" className="flex h-full flex-col items-center justify-center gap-1 text-emerald-800"><span className="text-4xl">{icon || "🌱"}</span><span className="text-[10px] font-semibold text-stone-500">Photo unavailable</span></div>}
  </div>;
}

const categories = ["All", "Vegetables", "Fruits", "Grains", "Dairy & Honey"];
const categoryKey = { All: "all", Vegetables: "vegetables", Fruits: "fruits", Grains: "grains", "Dairy & Honey": "dairy" };
const issueKeys = ["otpIssue", "locationIssue", "priceIssue", "paymentIssue", "other"];
const farmerPrompts = ["What is a fair selling price for organic tomatoes today?", "Help me write a crop description"];
const customerPrompts = ["Compare today's tomato prices near me", "Suggest fresh veggies for 4 people"];

function Logo({ small = false, tagline = "Farm-to-Home Direct Marketplace" }) {
  return <a href="#top" className={`flex items-center gap-2.5 ${small ? "" : "shrink-0"}`} aria-label="Kisan Direct home">
    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm"><Sprout size={22} strokeWidth={2.2} /></span>
    <span className="leading-tight"><span className="block font-display text-[17px] font-extrabold tracking-tight text-stone-900">Kisan<span className="text-emerald-700">Direct</span></span><span className="hidden text-[10px] font-medium tracking-wide text-stone-500 sm:block">{tagline}</span></span>
  </a>;
}

function MarketSnapshot({ products, query, setQuery, scrollToAuth, language, error }) {
  const matchingProducts = products.filter((item) => `${item.name} ${item.farmer} ${item.category}`.toLowerCase().includes(query.toLowerCase()));
  return <Localized language={language}><section id="market-prices" className="section-anchor bg-white py-16 sm:py-20">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div><p className="text-xs font-extrabold uppercase tracking-[.17em] text-emerald-700">Market snapshot</p><h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">Know the price. Grow the trust.</h2><p className="mt-2 text-sm text-stone-500">Illustrative market references · Sample data</p></div>
        <div className="relative w-full md:max-w-sm"><label htmlFor="market-search" className="sr-only">Search crop or region</label><input id="market-search" value={query} onChange={(event) => setQuery(event.target.value)} className="field pl-10" placeholder="Search crop or region..." /><span className="absolute left-3.5 top-2.5 text-stone-400"><CircleHelp size={17} /></span></div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {matchingProducts.map((item) => <article key={item.name} className="overflow-hidden rounded-xl border border-stone-200 bg-white transition hover:-translate-y-0.5 hover:shadow-card">
          <div className="relative"><ProductImage image={item.image} fallbackImage={item.fallbackImage} alt={item.name} icon={item.icon} /><span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold ${item.name === "Wheat" ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-800"}`}>{item.name === "Wheat" ? "-0.8%" : "+2.4%"}</span></div>
          <div className="p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="font-display text-base font-extrabold text-stone-900">{item.name}</h3><p className="mt-1 text-xs text-stone-500">{item.farmer}</p></div><p className="whitespace-nowrap font-display text-lg font-extrabold text-emerald-800">₹{item.direct}<span className="text-xs font-semibold text-stone-500"> / kg</span></p></div><button onClick={() => scrollToAuth("customer")} className="mt-4 w-full rounded-lg border border-emerald-200 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-700 hover:text-white">Explore produce <ArrowRight size={13} className="ml-1 inline" /></button></div>
        </article>)}
      </div>
      {!matchingProducts.length && <p className="py-12 text-center text-sm text-stone-500">No crops or regions matched your search.</p>}
      <p className="mt-4 text-[11px] leading-5 text-stone-500">Sample references only. Market rates vary by mandi, grade, season, and date.</p>
    </div>
  </section></Localized>;
}

function App() {
  const [session, setSession] = useState(() => readSession());
  const [workspace, setWorkspace] = useState(() => readSession()?.user?.role || null);
  const [language, setLanguage] = useState(() => {
    try {
      const savedLanguage = window.localStorage.getItem("kisandirect-language");
      return ["en", "kn", "hi"].includes(savedLanguage) ? savedLanguage : "en";
    } catch {
      return "en";
    }
  });
  const [paymentDetails, setPaymentDetails] = useState({
    accountName: "",
    accountNumber: "",
    ifsc: "",
    upiId: "",
    qr: "",
    methods: [],
  });
  const [role, setRole] = useState("customer");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [passwordSuggestion, setPasswordSuggestion] = useState("");
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get("resetToken") || "");
  const [passwordRecoveryView, setPasswordRecoveryView] = useState(() => (
    new URLSearchParams(window.location.search).has("resetToken") ? "reset" : null
  ));
  const [authTab, setAuthTab] = useState(() => (
    new URLSearchParams(window.location.search).has("resetToken") ? "login" : "signup"
  ));
  const [loginMethod, setLoginMethod] = useState("email");
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otp, setOtp] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [toast, setToast] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatRole, setChatRole] = useState("customer");
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [supportRole, setSupportRole] = useState("Customer");
  const [supportInfo, setSupportInfo] = useState({ email: "", phone: "" });
  const [supportInfoError, setSupportInfoError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [marketListings, setMarketListings] = useState([]);
  const [marketLoadError, setMarketLoadError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantImage, setAssistantImage] = useState(null);
  const [assistantError, setAssistantError] = useState("");
  const [signupCoordinates, setSignupCoordinates] = useState(null);
  const signupNameError = validateSignupName(signupName);
  const signupPasswordError = validateSignupPassword(signupPassword, signupName, signupEmail);
  const t = translations[language];
  const assistantImagePreview = useMemo(() => assistantImage ? URL.createObjectURL(assistantImage) : "", [assistantImage]);

  useEffect(() => () => {
    if (assistantImagePreview) URL.revokeObjectURL(assistantImagePreview);
  }, [assistantImagePreview]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem("kisandirect-language", language);
    } catch {
      // Keep the selected language for this app session if storage is unavailable.
    }
  }, [language]);

  useEffect(() => {
    let active = true;
    api.get("/products").then((items) => {
      if (active) {
        setMarketListings(items);
        setMarketLoadError("");
      }
    }).catch((error) => {
      if (active) setMarketLoadError(error.message);
    });
    api.get("/public-config").then((config) => {
      if (active) setSupportInfo(config);
    }).catch((error) => {
      if (active) setSupportInfoError(error.message);
    });
    if (session?.token) {
      api.get("/auth/me").then(({ user }) => {
        if (!active) return;
        const nextSession = { token: session.token, user };
        saveSession(nextSession.token, user);
        setSession(nextSession);
        setWorkspace(user.role);
      }).catch(() => {
        if (!active) return;
        clearSession();
        setSession(null);
        setWorkspace(null);
      });
    }
    return () => { active = false; };
  }, []);

  const products = useMemo(() => marketListings.map((item) => {
    const crop = item.cropName.toLowerCase();
    const cropKey = Object.keys(snapshotImages).find((key) => crop.includes(key));
    const fallbackImage = cropKey ? snapshotImages[cropKey] : "";
    const sellerImage = /^(https?:\/\/|data:image\/)/i.test(item.imageUrl || "") ? item.imageUrl : "";
    return {
      id: item._id, name: item.cropName, category: item.category || "Other",
      farmer: item.farmLocation || item.farmerName, distance: "—",
      market: Number(item.marketRefPrice || item.pricePerUnit), direct: Number(item.pricePerUnit),
      savings: item.marketRefPrice ? Math.round((item.marketRefPrice - item.pricePerUnit) / item.marketRefPrice * 1000) / 10 : 0,
      icon: crop.includes("tomato") ? "🍅" : crop.includes("onion") ? "🧅" : crop.includes("potato") ? "🥔" : crop.includes("spinach") ? "🥬" : crop.includes("wheat") ? "🌾" : "🌱",
      color: "bg-emerald-50",
      image: sellerImage || fallbackImage,
      fallbackImage,
    };
  }), [marketListings]);

  const filteredProducts = useMemo(() => products.filter((item) => {
    const matchesCategory = category === "All" || item.category === category;
    const matchesQuery = `${item.name} ${item.farmer} ${item.category}`.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  }), [category, query]);

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3400);
  };

  const enableLocation = () => {
    setLocationOpen(false);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          setLocationEnabled(true);
          api.get(`/products?lat=${coords.latitude}&lng=${coords.longitude}`).then(setMarketListings).catch((error) => showToast(error.message));
          showToast(t.located);
        },
        () => { showToast(t.locationDenied); },
        { timeout: 5000, maximumAge: 60000 },
      );
    } else {
      setLocationEnabled(true);
      showToast(t.located);
    }
  };

  const handleOtp = async () => {
    const inputId = authTab === "signup" ? "signup-email" : "login-contact";
    const email = document.getElementById(inputId)?.value.trim().toLowerCase();
    const purpose = authTab === "signup" ? "signup" : "login";
    setOtpSent(false);
    setOtpVerified(false);
    setOtp("");
    try {
      await api.post("/auth/send-email-otp", { email, purpose });
      setOtpSent(true);
      setAuthMessage(t.otpSent);
    } catch (error) {
      setAuthMessage(error.message);
    }
  };

  const clearOtpState = () => {
    setOtpSent(false);
    setOtpVerified(false);
    setOtp("");
  };

  const suggestSignupPassword = () => {
    try {
      setPasswordSuggestion(generateStrongSignupPassword(signupName, signupEmail));
      setAuthMessage("");
    } catch (error) {
      setPasswordSuggestion("");
      setAuthMessage(error.message);
    }
  };

  const applyPasswordSuggestion = () => {
    if (!passwordSuggestion || validateSignupPassword(passwordSuggestion, signupName, signupEmail)) return;
    setSignupPassword(passwordSuggestion);
    setPasswordSuggestion("");
  };

  const verifyOtp = async () => {
    const inputId = authTab === "signup" ? "signup-email" : "login-contact";
    const email = document.getElementById(inputId)?.value.trim().toLowerCase();
    const purpose = authTab === "signup" ? "signup" : "login";
    try {
      await api.post("/auth/verify-email-otp", { email, otp, purpose });
      setOtpVerified(true);
      setAuthMessage(t.otpVerified);
    } catch (error) {
      setOtpVerified(false);
      setAuthMessage(error.message);
    }
  };

  const requestSignupLocation = (event) => {
    if (!event.target.checked) {
      setSignupCoordinates(null);
      return;
    }
    if (!navigator.geolocation) {
      setAuthMessage(t.locationDenied);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setSignupCoordinates({ lat: coords.latitude, lng: coords.longitude }),
      () => {
        setSignupCoordinates(null);
        setAuthMessage(t.locationDenied);
      },
      { timeout: 8000, maximumAge: 60000 },
    );
  };

  const enterSession = ({ token, user }) => {
    saveSession(token, user);
    setSession({ token, user });
    setWorkspace(user.role);
  };

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (authTab === "signup") {
      const nameError = validateSignupName(signupName);
      if (nameError) {
        setAuthMessage(nameError);
        return;
      }
      const passwordError = validateSignupPassword(signupPassword, signupName, signupEmail);
      if (passwordError) {
        setAuthMessage(passwordError);
        return;
      }
    }
    if (authTab === "signup" && Number(data.get("age")) < 18) {
      setAuthMessage(t.ageError);
      return;
    }
    if ((authTab === "signup" || loginMethod === "email") && !otpVerified) {
      setAuthMessage(t.emailVerifyRequired);
      return;
    }
    setAuthBusy(true);
    try {
      let result;
      if (authTab === "signup") {
        const village = String(data.get("village") || "");
        const [district, ...stateParts] = village.split(",").map((part) => part.trim());
        const values = {
          fullName: normalizeSignupName(data.get("name")), email: data.get("email"), emailOtp: otp, age: Number(data.get("age")),
          phone: data.get("phone"), password: data.get("password"), role,
          location: { address: data.get("address") || village, district: role === "farmer" ? district : "", state: stateParts.join(", "), ...(signupCoordinates || {}) },
          ...(role === "farmer" ? {
            farmName: data.get("farmName"), farmSizeAcres: Number(data.get("farmSize")),
            primaryCrops: String(data.get("crops") || "").split(",").map((crop) => crop.trim()).filter(Boolean),
          } : {
            deliveryAddress: data.get("address"), pincode: data.get("pincode"),
            preferredCategories: String(data.get("categories") || "").split(",").map((categoryName) => categoryName.trim()),
          }),
        };
        result = await api.post("/auth/register", values);
      } else {
        const contact = String(data.get("loginContact") || "").trim();
        result = await api.post("/auth/login", {
          ...(loginMethod === "phone"
            ? { phone: contact.replace(/\D/g, "").slice(-10), password: data.get("loginPassword") }
            : { email: contact, otp }),
          role,
        });
      }
      enterSession(result);
    } catch (error) {
      setAuthMessage(error.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const clearResetTokenFromUrl = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("resetToken");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const leavePasswordRecovery = () => {
    setPasswordRecoveryView(null);
    setResetToken("");
    setAuthMessage("");
    clearResetTokenFromUrl();
  };

  const handleForgotPassword = async (event) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("recoveryEmail") || "").trim();
    setAuthBusy(true);
    setAuthMessage("");
    try {
      const result = await api.post("/auth/forgot-password", { email });
      setAuthMessage(result.message);
    } catch (error) {
      setAuthMessage(error.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get("newPassword") || "");
    if (password !== data.get("confirmPassword")) {
      setAuthMessage(t.passwordsDontMatch);
      return;
    }
    setAuthBusy(true);
    setAuthMessage("");
    try {
      const result = await api.post("/auth/reset-password", { token: resetToken, password });
      logout();
      setPasswordRecoveryView(null);
      setResetToken("");
      clearResetTokenFromUrl();
      setAuthTab("login");
      setLoginMethod("email");
      setAuthMessage(result.message);
    } catch (error) {
      setAuthMessage(error.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSupport = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await api.post("/support/report", {
        role: String(supportRole).toLowerCase(),
        issueCategory: data.get("issueCategory"),
        description: data.get("description"),
        contactInfo: data.get("contactInfo"),
      });
      form.reset();
      showToast(language === "kn" ? "ಸಂದೇಶ ಕಳುಹಿಸಲಾಗಿದೆ. ನಾವು ಶೀಘ್ರದಲ್ಲೇ ಸಂಪರ್ಕಿಸುತ್ತೇವೆ." : language === "hi" ? "संदेश भेज दिया गया। हम जल्द संपर्क करेंगे।" : "Your report is in. Our support team will be in touch soon.");
    } catch (error) {
      showToast(error.message);
    }
  };

  const askAssistant = async (text) => {
    const question = text.trim();
    if ((!question && !assistantImage) || assistantBusy) return;
    const priorHistory = messages.map((message) => ({
      role: message.from === "user" ? "user" : "model",
      parts: [{ text: message.text }],
    }));
    setMessages((current) => [...current, ...(question ? [{ from: "user", text: question }] : [])]);
    setAssistantBusy(true);
    setAssistantError("");
    try {
      const body = new FormData();
      body.append("message", question);
      body.append("role", chatRole);
      body.append("language", language === "kn" ? "Kannada" : language === "hi" ? "Hindi" : "English");
      body.append("history", JSON.stringify(priorHistory));
      if (assistantImage) body.append("cropImage", assistantImage);
      const result = await api.post("/ai/assist", body);
      setMessages((current) => [...current, { from: "assistant", text: result.text }]);
      setChatInput("");
      setAssistantImage(null);
    } catch (error) {
      setAssistantError(error.message);
    } finally {
      setAssistantBusy(false);
    }
  };

  const startVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setAssistantError("Speech recognition is not available in this browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === "kn" ? "kn-IN" : language === "hi" ? "hi-IN" : "en-IN";
    recognition.onresult = (event) => setChatInput(event.results[0][0].transcript);
    recognition.onerror = () => setAssistantError("Could not recognize speech. Please try again.");
    recognition.start();
  };

  const scrollToAuth = (nextRole = "customer") => {
    setRole(nextRole);
    setAuthTab("signup");
    document.getElementById("auth-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const navLinks = [
    { href: "#about-us", label: t.about },
    { href: "#how-it-helps", label: "Features" },
    { href: "#market-prices", label: "Live Prices" },
    { href: "#how-it-helps", label: "How It Works" },
    { href: "#contact-support", label: "Contact" },
  ];

  const logout = () => {
    clearSession();
    setSession(null);
    setWorkspace(null);
  };
  const deleteAccount = async () => {
    try {
      await api.delete("/auth/account");
      logout();
    } catch (error) {
      window.alert(error.message);
    }
  };
  if (workspace && session?.user && !resetToken) return <Workspace role={workspace} user={session.user} language={language} onLanguageChange={setLanguage} paymentDetails={paymentDetails} setPaymentDetails={setPaymentDetails} onLogout={logout} onDeleteAccount={deleteAccount} />;

  return <Localized language={language}><div id="top" className="min-h-screen bg-cream">
    <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-5 px-4 sm:px-6 lg:px-8">
        <Logo tagline={t.tagline} />
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
          {navLinks.map((link) => <a key={link.label} className="text-[13px] font-semibold text-stone-600 transition hover:text-emerald-700" href={link.href}>{link.label}</a>)}
        </nav>
        <div className="flex items-center gap-2.5">
          <div className="relative hidden sm:block">
            <label htmlFor="language" className="sr-only">Select language</label>
            <select id="language" value={language} onChange={(event) => setLanguage(event.target.value)} className="cursor-pointer appearance-none rounded-xl border border-stone-200 bg-white py-2 pl-3 pr-8 text-xs font-semibold text-stone-700 outline-none hover:border-stone-300 focus:ring-2 focus:ring-emerald-100">
              <option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिंदी</option>
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-2.5 text-stone-500" />
          </div>
          <button onClick={() => locationEnabled ? showToast(t.located) : setLocationOpen(true)} className={`hidden items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:flex ${locationEnabled ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-stone-200 bg-white text-stone-700 hover:border-emerald-300 hover:text-emerald-800"}`}>
            <MapPin size={14} />{locationEnabled ? t.located : t.location}
          </button>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="rounded-lg p-2 text-stone-700 lg:hidden" aria-label="Toggle menu">{mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}</button>
          <a href="#auth-card" onClick={() => { setRole("customer"); setAuthTab("login"); setLoginMethod("email"); setAuthMessage(""); }} className="hidden rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50 sm:inline-flex">Customer portal</a>
          <a href="#auth-card" onClick={() => { setRole("farmer"); setAuthTab("login"); setLoginMethod("email"); setAuthMessage(""); }} className="hidden rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800 lg:inline-flex">Farmer portal <ArrowRight size={13} className="ml-1" /></a>
        </div>
      </div>
      {mobileMenuOpen && <div className="border-t border-stone-100 bg-white px-5 py-3 lg:hidden">
        <div className="mx-auto flex max-w-7xl flex-col gap-1">{navLinks.map((link) => <a key={link.label} href={link.href} onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-stone-700 hover:bg-emerald-50">{link.label}</a>)}
          <button onClick={() => { setLocationOpen(true); setMobileMenuOpen(false); }} className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-emerald-800"><MapPin size={16} />{t.location}</button>
          <select value={language} onChange={(event) => setLanguage(event.target.value)} className="mx-3 my-2 w-fit rounded-lg border border-stone-200 px-3 py-2 text-sm"><option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिंदी</option></select>
        </div>
      </div>}
    </header>

    <main>
      <section className="hero-wash overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-[1.03fr_.97fr] lg:gap-16 lg:px-8 lg:pb-24 lg:pt-16">
          <div className="max-w-[620px]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-white/80 px-3.5 py-2 text-xs font-bold text-emerald-800 shadow-sm">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100"><Leaf size={12} /></span>{t.heroEyebrow}
            </div>
            <h1 className="font-display text-[42px] font-extrabold leading-[1.1] tracking-[-.045em] text-stone-900 sm:text-5xl lg:text-[58px]">{t.heroTitle}</h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-stone-600 sm:text-lg sm:leading-8">{t.heroText}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => scrollToAuth("farmer")} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/10 transition hover:-translate-y-0.5 hover:bg-emerald-800">{t.joinFarmer}<ArrowRight size={16} /></button>
              <a href="#market-prices" className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-5 py-3.5 text-sm font-bold text-stone-700 transition hover:border-emerald-300 hover:text-emerald-800">{t.shopProduce}<ShoppingBasket size={17} /></a>
            </div>
            <div className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-stone-200 rounded-2xl border border-white/80 bg-white/70 px-2 py-4 shadow-sm backdrop-blur">
              <div className="px-3 text-center sm:px-5"><p className="font-display text-2xl font-extrabold text-emerald-800">0%</p><p className="mt-1 text-[10px] font-semibold leading-4 text-stone-500 sm:text-xs">{t.noMiddlemen}</p></div>
              <div className="px-3 text-center sm:px-5"><p className="font-display text-2xl font-extrabold text-emerald-800">24h</p><p className="mt-1 text-[10px] font-semibold leading-4 text-stone-500 sm:text-xs">{t.farmDoor}</p></div>
              <div className="px-3 text-center sm:px-5"><p className="font-display text-2xl font-extrabold text-emerald-800">Live</p><p className="mt-1 text-[10px] font-semibold leading-4 text-stone-500 sm:text-xs">{t.priceClarity}</p></div>
            </div>
            <button onClick={() => locationEnabled ? showToast(t.located) : setLocationOpen(true)} className="mt-5 flex items-center gap-2 text-left text-xs leading-5 text-stone-500 transition hover:text-emerald-800">
              <LocateFixed size={16} className="shrink-0 text-emerald-700" />{t.locationHint}
            </button>
          </div>

          <div id="auth-card" className="mx-auto w-full max-w-[500px] scroll-mt-24 rounded-[26px] border border-stone-200/80 bg-white p-5 shadow-[0_24px_70px_-35px_rgba(15,80,40,.35)] sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div><h2 className="font-display text-xl font-extrabold tracking-tight text-stone-900">{passwordRecoveryView === "request" ? t.forgotPassword : passwordRecoveryView === "reset" ? t.resetPassword : authTab === "login" ? t.welcomeBack : t.authTitle}</h2><p className="mt-1 text-xs text-stone-500">{passwordRecoveryView === "request" ? t.resetEmailInstructions : passwordRecoveryView === "reset" ? t.resetPasswordInstructions : t.authSub}</p></div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Sprout size={21} /></div>
            </div>
            <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1">
              <button onClick={() => { leavePasswordRecovery(); setAuthTab("login"); setLoginMethod("email"); setOtpSent(false); setOtpVerified(false); setAuthMessage(""); }} className={`rounded-lg py-2.5 text-sm font-bold transition ${authTab === "login" ? "bg-white text-emerald-800 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>{t.login}</button>
              <button onClick={() => { leavePasswordRecovery(); setAuthTab("signup"); setOtpSent(false); setOtpVerified(false); setAuthMessage(""); }} className={`rounded-lg py-2.5 text-sm font-bold transition ${authTab === "signup" ? "bg-white text-emerald-800 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>{t.signup}</button>
            </div>
            {!passwordRecoveryView && <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => setRole("customer")} className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-xs font-bold transition ${role === "customer" ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-stone-200 text-stone-500 hover:border-stone-300"}`}><UserRound size={15} />{t.customer} <span className="font-medium opacity-70">({t.buyer})</span></button>
              <button onClick={() => setRole("farmer")} className={`flex items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-xs font-bold transition ${role === "farmer" ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-stone-200 text-stone-500 hover:border-stone-300"}`}><Sprout size={15} />{t.farmer} <span className="font-medium opacity-70">({t.seller})</span></button>
            </div>}

            <form onSubmit={passwordRecoveryView === "request" ? handleForgotPassword : passwordRecoveryView === "reset" ? handlePasswordReset : handleAuthSubmit} className="mt-5 space-y-3.5">
              {passwordRecoveryView === "request" ? <>
                <div><label className="label" htmlFor="recovery-email">{t.email}</label><input id="recovery-email" name="recoveryEmail" type="email" autoComplete="email" className="field" required /></div>
              </> : passwordRecoveryView === "reset" ? <>
                <div><label className="label" htmlFor="new-password">{t.newPassword}</label><input id="new-password" name="newPassword" type="password" autoComplete="new-password" minLength="8" className="field" required /></div>
                <div><label className="label" htmlFor="confirm-new-password">{t.confirmPassword}</label><input id="confirm-new-password" name="confirmPassword" type="password" autoComplete="new-password" minLength="8" className="field" required /></div>
              </> : authTab === "signup" ? <>
                <div className="grid grid-cols-2 gap-3">
                  <div><label className="label" htmlFor="full-name">{t.name}</label><input id="full-name" name="name" value={signupName} onChange={(event) => { setSignupName(event.target.value); setPasswordSuggestion(""); }} maxLength={120} autoComplete="name" aria-invalid={Boolean(signupName && signupNameError)} aria-describedby="signup-name-feedback signup-name-hint" className="field" placeholder={t.name} required />{signupName && <p id="signup-name-feedback" role="status" aria-live="polite" className={`mt-1 text-[10px] ${signupNameError ? "text-red-700" : "text-emerald-700"}`}>{signupNameError || "Name looks good."}</p>}<p id="signup-name-hint" className="mt-1 text-[10px] text-stone-500">{t.realNameHint}</p></div>
                  <div><label className="label" htmlFor="age">{t.age}</label><input id="age" name="age" type="number" min="18" max="120" className="field" placeholder="18+" required /><p className="mt-1 text-[10px] text-stone-400">{t.ageError}</p></div>
                </div>
                <div>
                  <label className="label" htmlFor="signup-email">{t.email}</label>
                  <div className="flex gap-2"><input id="signup-email" name="email" type="email" value={signupEmail} onChange={(event) => { setSignupEmail(event.target.value); setPasswordSuggestion(""); clearOtpState(); }} className="field min-w-0 flex-1" title="Enter a valid email address using a real, reachable domain." required /><button type="button" onClick={handleOtp} className="shrink-0 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-800 transition hover:bg-amber-200">{t.sendOtp}</button></div>
                  <p className="mt-1 text-[10px] text-stone-500">Use an email address with a real, reachable domain.</p>
                  {otpSent && <div className="mt-2 flex gap-2"><input aria-label="6-digit email verification code" inputMode="numeric" maxLength="6" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} className="field tracking-[.3em]" placeholder="• • • • • •" /><button type="button" onClick={verifyOtp} className={`shrink-0 rounded-xl px-3 text-xs font-bold ${otpVerified ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{otpVerified ? <span className="flex items-center gap-1"><Check size={14} />{t.otpVerified}</span> : t.verifyOtp}</button></div>}
                  {otpSent && <p className="mt-1 text-[10px] text-emerald-700">{t.otpSent}</p>}
                </div>
                <div>
                  <label className="label" htmlFor="signup-phone">{t.phone}</label>
                  <div className="flex gap-2"><div className="field flex max-w-[90px] items-center gap-1.5 text-stone-500">🇮🇳 <span>+91</span></div><input id="signup-phone" name="phone" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" title="Enter a valid 10-digit Indian mobile number beginning with 6–9." className="field min-w-0 flex-1" placeholder="10-digit mobile number" required /></div>
                  <p className="mt-1 text-[10px] text-stone-500">Use a valid 10-digit Indian mobile number beginning with 6–9.</p>
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2"><label className="label" htmlFor="signup-password">{t.password}</label><button type="button" onClick={suggestSignupPassword} className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 hover:underline"><Sparkles size={13} />Suggest Strong Password</button></div>
                  <input id="signup-password" name="password" type="password" autoComplete="new-password" value={signupPassword} onChange={(event) => setSignupPassword(event.target.value)} minLength="10" aria-invalid={Boolean(signupPassword && signupPasswordError)} aria-describedby="signup-password-feedback" className="field" placeholder="At least 10 characters" required />
                  <p id="signup-password-feedback" role="status" aria-live="polite" className={`mt-1 text-[10px] ${signupPassword ? signupPasswordError ? "text-red-700" : "text-emerald-700" : "text-stone-500"}`}>{signupPassword ? signupPasswordError || "Password meets all requirements." : "Use uppercase, lowercase, a number, a special character, and avoid predictable patterns."}</p>
                  {passwordSuggestion && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-emerald-50 px-3 py-2"><code className="break-all text-xs font-bold tracking-wide text-emerald-900">{passwordSuggestion}</code><button type="button" onClick={applyPasswordSuggestion} disabled={Boolean(validateSignupPassword(passwordSuggestion, signupName, signupEmail))} className="shrink-0 rounded-md bg-emerald-700 px-2.5 py-1.5 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Apply suggestion</button></div>}
                </div>
                {role === "customer" ? <div className="grid grid-cols-2 gap-3">
                  <div><label className="label" htmlFor="address">{t.address}</label><input id="address" name="address" className="field" maxLength={300} placeholder="House, street, village / city" required /><p className="mt-1 text-[10px] text-stone-500">Choose this saved address or enter a different one when ordering.</p></div>
                  <div><label className="label" htmlFor="pincode">{t.pincode}</label><input id="pincode" name="pincode" inputMode="numeric" pattern="[0-9]{6}" className="field" placeholder="560001" required /></div>
                  <div className="col-span-2"><label className="label" htmlFor="produce">{t.categories}</label><select id="produce" name="categories" className="field"><option>Vegetables, Fruits</option><option>Grains & pulses</option><option>Dairy & honey</option><option>Everything fresh</option></select></div>
                </div> : <div className="grid grid-cols-2 gap-3">
                  <div><label className="label" htmlFor="farm-name">{t.farmName}</label><input id="farm-name" name="farmName" className="field" placeholder="Green Valley Farm" required /></div>
                  <div><label className="label" htmlFor="village">{t.village}</label><input id="village" name="village" className="field" placeholder="Village, district" required /></div>
                  <div><label className="label" htmlFor="farm-size">{t.farmSize}</label><input id="farm-size" name="farmSize" type="number" min="0.1" step="0.1" className="field" placeholder="e.g. 2.5" required /></div>
                  <div><label className="label" htmlFor="crops">{t.crops}</label><input id="crops" name="crops" className="field" placeholder="Tomatoes, ragi…" required /></div>
                </div>}
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-stone-50 px-3 py-2.5 text-[11px] leading-4 text-stone-600"><input name="locationConsent" type="checkbox" onChange={requestSignupLocation} className="mt-0.5 accent-emerald-700" />{t.allowLocation}</label>
              </> : <>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs leading-5 text-emerald-900"><ShieldCheck size={15} className="mr-1 inline" />Secure sign-in for your {role === "farmer" ? t.farmer.toLowerCase() : t.customer.toLowerCase()} account</div>
                <div className="grid grid-cols-2 rounded-xl bg-stone-100 p-1">
                  <button type="button" onClick={() => { setLoginMethod("email"); setOtpSent(false); setOtpVerified(false); setAuthMessage(""); }} className={`rounded-lg py-2 text-[10px] font-bold transition ${loginMethod === "email" ? "bg-white text-emerald-800 shadow-sm" : "text-stone-500"}`}>{t.loginWithEmail}</button>
                  <button type="button" onClick={() => { setLoginMethod("phone"); setOtpSent(false); setOtpVerified(false); setAuthMessage(""); }} className={`rounded-lg py-2 text-[10px] font-bold transition ${loginMethod === "phone" ? "bg-white text-emerald-800 shadow-sm" : "text-stone-500"}`}>{t.loginWithPhone}</button>
                </div>
                <div>
                  <label className="label" htmlFor="login-contact">{loginMethod === "phone" ? t.phone : t.email}</label>
                  {loginMethod === "email"
                    ? <div className="flex gap-2"><input id="login-contact" name="loginContact" type="email" autoComplete="email" onChange={clearOtpState} className="field min-w-0 flex-1" required /><button type="button" onClick={handleOtp} className="shrink-0 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-800 transition hover:bg-amber-200">{t.sendOtp}</button></div>
                    : <input id="login-contact" name="loginContact" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" className="field" required />}
                </div>
                {loginMethod === "email" ? otpSent ? <div className="space-y-2"><div className="flex gap-2"><input aria-label="Login email verification code" inputMode="numeric" maxLength="6" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} className="field tracking-[.3em]" placeholder="• • • • • •" /><button type="button" onClick={verifyOtp} className={`shrink-0 rounded-xl px-3 text-xs font-bold ${otpVerified ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-700"}`}>{otpVerified ? <span className="flex items-center gap-1"><Check size={14} />{t.otpVerified}</span> : t.verifyOtp}</button></div><p className="text-[10px] text-emerald-700">{t.otpSent}</p></div> : null : <>
                  <div><label className="label" htmlFor="login-password">{t.password}</label><input id="login-password" name="loginPassword" type="password" autoComplete="current-password" minLength="8" className="field" required /></div>
                  <button type="button" onClick={() => { setPasswordRecoveryView("request"); setAuthMessage(""); }} className="text-xs font-semibold text-emerald-800 hover:underline">{t.forgotPassword}</button>
                </>}
              </>}
              {passwordRecoveryView && <button type="button" onClick={leavePasswordRecovery} className="text-xs font-semibold text-stone-600 hover:text-emerald-800">{t.backToLogin}</button>}
              {authMessage && <p role="status" className={`rounded-lg px-3 py-2 text-xs font-semibold ${authMessage.includes("18") || authMessage.includes("Enter") || authMessage.includes("invalid") || authMessage.includes("required") || authMessage.includes("unavailable") || authMessage.includes("could not") || authMessage.includes("not match") || authMessage.includes("must contain") || authMessage === t.passwordsDontMatch ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>{authMessage}</p>}
              <button disabled={authBusy || (!passwordRecoveryView && authTab === "signup" && (Boolean(signupNameError) || Boolean(signupPasswordError)))} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/10 transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">{authBusy ? "Please wait…" : passwordRecoveryView === "request" ? t.sendResetLink : passwordRecoveryView === "reset" ? t.changePassword : authTab === "signup" ? t.createAccount : t.continue}<ArrowRight size={16} /></button>
              {!passwordRecoveryView && <p className="text-center text-[10px] leading-4 text-stone-400">By continuing, you agree to our Terms of Service and Privacy Policy.</p>}
            </form>
          </div>
        </div>
      </section>

      <MarketSnapshot products={products} query={query} setQuery={setQuery} scrollToAuth={scrollToAuth} language={language} error={marketLoadError} />
      <section id="market-data-legacy" className="hidden">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl"><span className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.15em] text-emerald-700"><TrendingDown size={15} />Live price board · Bengaluru region</span><h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-stone-900 sm:text-4xl">{t.marketTitle}</h2><p className="mt-3 text-sm leading-6 text-stone-500 sm:text-base">{t.marketSub}</p></div>
            <div className="flex shrink-0 items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-50"></span><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600"></span></span>Updated today, 9:30 AM</div>
          </div>
          <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-sm"><label htmlFor="market-search-legacy" className="sr-only">Search produce or farmer</label><input id="market-search-legacy" value={query} onChange={(event) => setQuery(event.target.value)} className="field pl-10" placeholder={t.search} /><span className="absolute left-3.5 top-2.5 text-stone-400"><CircleHelp size={17} /></span></div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">{categories.map((item) => <button key={item} onClick={() => setCategory(item)} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold transition ${category === item ? "bg-emerald-700 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>{t[categoryKey[item]]}</button>)}</div>
          </div>
          <div className="mt-5 hidden overflow-hidden rounded-2xl border border-stone-200 md:block">
            <table className="w-full text-left">
              <thead className="bg-stone-50 text-[10px] font-bold uppercase tracking-wider text-stone-500"><tr><th className="px-5 py-4">{t.product}</th><th className="px-4 py-4">{t.nearest}</th><th className="px-4 py-4">{t.marketPrice}</th><th className="px-4 py-4">{t.directPrice}</th><th className="px-4 py-4">{t.savings}</th><th className="px-4 py-4"></th></tr></thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {filteredProducts.map((item) => <tr key={item.name} className="transition hover:bg-stone-50/70">
                  <td className="px-5 py-4"><div className="flex items-center gap-3"><span className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${item.color}`}>{item.icon}</span><div><p className="text-sm font-bold text-stone-800">{item.name}</p><p className="mt-0.5 text-[10px] text-stone-400">{item.harvest}</p></div></div></td>
                  <td className="px-4 py-4"><p className="text-xs font-semibold text-stone-700">{item.farmer}</p><p className="mt-1 flex items-center gap-1 text-[10px] text-stone-400"><MapPin size={11} />{locationEnabled ? item.distance : item.distance} km away</p></td>
                  <td className="px-4 py-4 text-sm text-stone-400 line-through">₹{item.market}<span className="text-[10px]">/kg</span></td><td className="px-4 py-4 text-base font-extrabold text-emerald-800">₹{item.direct}<span className="text-[10px] font-medium text-stone-400">/kg</span></td>
                  <td className="px-4 py-4"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">{item.savings}%</span></td><td className="px-4 py-4"><button onClick={() => scrollToAuth("customer")} className="whitespace-nowrap rounded-lg border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-700 hover:text-white">{t.buy}</button></td>
                </tr>)}
                {!filteredProducts.length && <tr><td colSpan="6" className="px-5 py-12 text-center text-sm text-stone-500">No produce matched your search. Try another name or category.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:hidden">
            {filteredProducts.map((item) => <article key={item.name} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><span className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${item.color}`}>{item.icon}</span><div><h3 className="text-sm font-bold">{item.name}</h3><p className="mt-1 text-[10px] text-stone-500">{item.farmer} · {item.distance} km</p></div></div><div className="mt-4 flex items-end justify-between"><div><p className="text-xs text-stone-400 line-through">Market ₹{item.market}/kg</p><p className="mt-0.5 text-lg font-extrabold text-emerald-800">₹{item.direct}<span className="text-xs font-medium text-stone-400">/kg</span><span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold">{item.savings}% saved</span></p></div><button onClick={() => scrollToAuth()} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white">{t.buy}</button></div></article>)}
            {!filteredProducts.length && <p className="col-span-full py-8 text-center text-sm text-stone-500">No produce matched your search.</p>}
          </div>
          <p className="mt-4 text-[10px] leading-5 text-stone-400">* Market prices are indicative local estimates for comparison. Final farmer prices may vary by season, quality, and delivery distance.</p>
        </div>
      </section>

      <section id="how-it-helps" className="section-anchor bg-stone-50 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center"><span className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">One simple connection</span><h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-stone-900 sm:text-4xl">A better way from farm to table.</h2><p className="mt-3 text-sm leading-6 text-stone-500 sm:text-base">A shorter supply chain means more value stays where it belongs.</p></div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-card sm:p-8">
              <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"><Sprout size={22} /></span><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-emerald-700">Grow with us</p><h3 className="font-display text-xl font-extrabold">{t.forFarmers}</h3></div></div>
              <div className="mt-7 space-y-6">
                {[{ icon: Coins, title: t.fairPricing, desc: "Set your own price with live mandi rates as your guide." }, { icon: UsersRound, title: t.zeroMiddlemen, desc: "Keep more of every rupee by selling straight to your customers." }, { icon: Zap, title: t.aiListing, desc: "Create clear, compelling crop listings with helpful AI tools." }].map(({ icon: Icon, title, desc }, i) => <div key={title} className="flex gap-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Icon size={17} /></span><div><p className="text-sm font-bold text-stone-800"><span className="mr-1.5 text-xs font-semibold text-emerald-700">0{i + 1}</span>{title}</p><p className="mt-1 text-xs leading-5 text-stone-500">{desc}</p></div></div>)}
              </div><button onClick={() => scrollToAuth("farmer")} className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-emerald-800 hover:text-emerald-950">{t.joinFarmer}<ArrowRight size={14} /></button>
            </div>
            <div className="rounded-3xl border border-amber-100 bg-white p-6 shadow-card sm:p-8">
              <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-800"><ShoppingBasket size={22} /></span><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-amber-700">Know your food</p><h3 className="font-display text-xl font-extrabold">{t.forCustomers}</h3></div></div>
              <div className="mt-7 space-y-6">
                {[{ icon: Clock3, title: t.harvestFresh, desc: "Every listing tells you when your food was picked or prepared." }, { icon: TrendingDown, title: t.lowerPrices, desc: "Enjoy quality farm-fresh food at a better price than supermarkets." }, { icon: MapPin, title: t.localDiscovery, desc: "Meet the growers nearby and make every purchase more local." }].map(({ icon: Icon, title, desc }, i) => <div key={title} className="flex gap-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Icon size={17} /></span><div><p className="text-sm font-bold text-stone-800"><span className="mr-1.5 text-xs font-semibold text-amber-700">0{i + 1}</span>{title}</p><p className="mt-1 text-xs leading-5 text-stone-500">{desc}</p></div></div>)}
              </div><button onClick={() => scrollToAuth("customer")} className="mt-7 inline-flex items-center gap-2 text-xs font-bold text-amber-800 hover:text-amber-950">{t.shopProduce}<ArrowRight size={14} /></button>
            </div>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[["01", "Find your harvest", "Discover seasonal produce and the farms growing it."], ["02", "Choose with confidence", "Compare farmer-provided prices and market references."], ["03", "Enjoy the good stuff", "Coordinate directly with your farmer for delivery and payment."]].map(([number, title, detail]) => <article key={number} className="rounded-xl border border-stone-200 bg-white p-5"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-sm font-extrabold text-amber-700">{number}</span><h3 className="mt-4 font-display text-base font-extrabold text-stone-900">{title}</h3><p className="mt-2 text-xs leading-5 text-stone-500">{detail}</p></article>)}
          </div>
          <div className="mt-12">
            <div className="mb-5 text-center"><p className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">Your KisanDirect</p><h3 className="mt-2 font-display text-2xl font-extrabold text-stone-900">A portal for every partner.</h3></div>
            <div className="grid gap-4 md:grid-cols-2">
              <button onClick={() => scrollToAuth("customer")} className="group rounded-2xl bg-emerald-800 p-6 text-left text-white transition hover:bg-emerald-900 sm:p-8"><p className="text-xs font-bold uppercase tracking-wider text-emerald-200">For customers</p><span className="mt-2 flex items-center justify-between font-display text-2xl font-extrabold">Fresh choices. Fair prices.<ArrowRight size={20} className="transition group-hover:translate-x-1" /></span></button>
              <button onClick={() => scrollToAuth("farmer")} className="group rounded-2xl border border-amber-200 bg-amber-50 p-6 text-left text-stone-900 transition hover:bg-amber-100 sm:p-8"><p className="text-xs font-bold uppercase tracking-wider text-amber-700">For farmers & sellers</p><span className="mt-2 flex items-center justify-between font-display text-2xl font-extrabold">Your farm. Your terms.<ArrowRight size={20} className="text-amber-700 transition group-hover:translate-x-1" /></span></button>
            </div>
          </div>
        </div>
      </section>

      <section id="about-us" className="section-anchor overflow-hidden bg-emerald-900 py-20 text-white sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 md:grid-cols-[.85fr_1.15fr] lg:px-8">
          <div className="relative mx-auto flex aspect-square w-full max-w-[400px] items-center justify-center overflow-hidden rounded-[36px] bg-emerald-800">
            <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, #86efac 0 1px, transparent 2px), radial-gradient(circle at 75% 65%, #fde68a 0 1px, transparent 2px)", backgroundSize: "32px 32px" }}></div>
            <div className="absolute left-9 top-10 h-40 w-40 rounded-full bg-emerald-700/80 blur-2xl"></div>
            <div className="relative flex h-56 w-56 items-center justify-center rounded-full border border-emerald-500/30 bg-gradient-to-br from-emerald-700 to-emerald-950 shadow-[0_20px_70px_rgba(0,0,0,.25)]"><Sprout size={100} strokeWidth={1.1} className="text-emerald-200" /></div>
            <div className="absolute bottom-8 left-7 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur"><p className="text-xs font-bold">From our farms</p><p className="mt-1 text-[10px] text-emerald-100/70">With care, to your table</p></div>
            <div className="absolute right-7 top-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-emerald-950"><Star size={23} fill="currentColor" /></div>
          </div>
          <div className="max-w-2xl"><span className="text-xs font-bold uppercase tracking-[.18em] text-emerald-300">Rooted in community</span><h2 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{t.aboutTitle}</h2><p className="mt-4 text-sm leading-7 text-emerald-100/75 sm:text-base">{t.aboutSub}</p>
            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[.06] p-5 sm:p-6"><p className="text-xs font-bold uppercase tracking-[.12em] text-amber-300">{t.ourMission}</p><p className="mt-3 text-sm leading-7 text-white/85">{t.missionText}</p></div>
            <div className="mt-7 flex flex-wrap gap-2">{[{ icon: UsersRound, label: t.community }, { icon: ShieldCheck, label: t.transparent }, { icon: Sprout, label: t.local }].map(({ icon: Icon, label }) => <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[.06] px-3 py-2 text-[11px] font-semibold text-emerald-100"><Icon size={13} className="text-amber-300" />{label}</span>)}</div>
          </div>
        </div>
      </section>

      <section id="contact-support" className="section-anchor bg-stone-50 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl"><span className="text-xs font-bold uppercase tracking-[.16em] text-emerald-700">We're right here</span><h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">{t.contactTitle}</h2><p className="mt-3 text-sm leading-6 text-stone-500 sm:text-base">{t.contactSub}</p></div>
          <div className="grid gap-6 lg:grid-cols-[.85fr_1.15fr]">
            <div className="flex flex-col justify-between rounded-3xl bg-emerald-800 p-6 text-white sm:p-8">
              <div><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-emerald-100"><MessageCircle size={23} /></span><h3 className="mt-5 font-display text-2xl font-extrabold">Here for every harvest.</h3><p className="mt-2 text-sm leading-6 text-emerald-100/70">Our regional support team understands your local market and is ready to listen.</p></div>
              <div className="mt-8 space-y-5">
                {supportInfo.phone && <div className="flex gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><Mic2 size={16} /></span><div><p className="text-[10px] font-semibold text-emerald-200">{t.helpline}</p><a href={`tel:${supportInfo.phone}`} className="mt-1 block text-sm font-bold hover:text-amber-200">{supportInfo.phone}</a></div></div>}
                {supportInfo.email && <div className="flex gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><Send size={16} /></span><div><p className="text-[10px] font-semibold text-emerald-200">{t.supportEmail}</p><a href={`mailto:${supportInfo.email}`} className="mt-1 block text-sm font-bold hover:text-amber-200">{supportInfo.email}</a></div></div>}
                {supportInfoError && <p className="text-xs text-amber-200">Support contact details are unavailable: {supportInfoError}</p>}
                <div className="flex gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"><Clock3 size={16} /></span><div><p className="text-[10px] font-semibold text-emerald-200">{t.supportHours}</p><p className="mt-1 text-sm font-bold">Mon – Sat · 8:00 AM – 6:00 PM IST</p></div></div>
              </div>
            </div>
            <form onSubmit={handleSupport} className="rounded-3xl border border-stone-200 bg-white p-6 shadow-card sm:p-8">
              <h3 className="font-display text-xl font-extrabold text-stone-900">{t.reportTitle}</h3><p className="mt-1 text-xs text-stone-500">{t.reportSub}</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="support-role">{t.yourRole}</label><select id="support-role" value={supportRole} onChange={(event) => setSupportRole(event.target.value)} className="field"><option>Customer</option><option>Farmer</option></select></div>
                <div><label className="label" htmlFor="issue-category">{t.issueCategory}</label><select id="issue-category" name="issueCategory" required defaultValue="" className="field"><option value="" disabled>{t.chooseIssue}</option>{issueKeys.map((key) => <option key={key}>{t[key]}</option>)}</select></div>
                <div><label className="label" htmlFor="support-contact">Email or phone</label><input id="support-contact" name="contactInfo" required className="field" placeholder="Email address or phone number" /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="issue-description">{t.description}</label><textarea id="issue-description" name="description" required minLength="10" rows="4" className="field resize-y" placeholder={language === "kn" ? "ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ…" : language === "hi" ? "अपनी समस्या के बारे में बताएँ…" : "Describe what happened and how we can help…"}></textarea></div>
              </div>
              <button type="submit" className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 sm:w-auto">{t.submitIssue}<ArrowRight size={16} /></button>
            </form>
          </div>
        </div>
      </section>
    </main>

    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8"><Logo small tagline={t.tagline} /><p className="text-xs text-stone-400">© 2025 Kisan Direct. Growing a fairer food future, together.</p><div className="flex gap-4 text-xs font-medium text-stone-500"><a href="#about-us" className="hover:text-emerald-700">{t.about}</a><a href="#contact-support" className="hover:text-emerald-700">{t.contact}</a></div></div>
    </footer>

    <button onClick={() => setChatOpen(!chatOpen)} aria-label={chatOpen ? "Close AI assistant" : "Open Kisan Direct AI assistant"} className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2.5 rounded-full bg-emerald-700 px-4 text-white shadow-[0_10px_30px_rgba(21,128,61,.38)] transition hover:-translate-y-1 hover:bg-emerald-800 sm:bottom-7 sm:right-7"><span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15"><MessageCircle size={19} /><span className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-emerald-700 bg-amber-400"></span></span><span className="text-xs font-bold">{t.chatTitle}</span></button>

    {chatOpen && <div className="fixed bottom-[88px] right-4 z-50 flex h-[min(580px,calc(100vh-125px))] w-[min(390px,calc(100vw-32px))] flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-[0_24px_80px_-20px_rgba(15,60,30,.35)] sm:bottom-24 sm:right-7">
      <div className="bg-emerald-800 px-5 py-4 text-white"><div className="flex items-center justify-between"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10"><Sprout size={21} /></span><div><h3 className="text-sm font-bold">{t.chatTitle}</h3><p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-emerald-100/80"><span className="h-1.5 w-1.5 rounded-full bg-lime-300"></span>{t.online}</p></div></div><button aria-label="Close assistant" onClick={() => setChatOpen(false)} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"><X size={18} /></button></div>
        <div className="mt-4 grid grid-cols-2 rounded-xl bg-black/10 p-1"><button onClick={() => setChatRole("customer")} className={`rounded-lg py-2 text-[10px] font-bold ${chatRole === "customer" ? "bg-white text-emerald-800" : "text-white/75"}`}>{t.askCustomer}</button><button onClick={() => setChatRole("farmer")} className={`rounded-lg py-2 text-[10px] font-bold ${chatRole === "farmer" ? "bg-white text-emerald-800" : "text-white/75"}`}>{t.askFarmer}</button></div>
      </div>
      <div className="chat-scroll flex-1 space-y-3 overflow-y-auto bg-stone-50 px-4 py-4">
        <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-stone-100 bg-white p-3 text-xs leading-5 text-stone-700 shadow-sm">{t.chatWelcome}</div>
        {messages.map((message, index) => <div key={`${message.from}-${index}`} className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-3 text-xs leading-5 ${message.from === "user" ? "ml-auto rounded-tr-md bg-emerald-700 text-white" : "rounded-tl-md border border-stone-100 bg-white text-stone-700 shadow-sm"}`}>{message.text}</div>)}
        {assistantBusy && <p className="w-fit rounded-2xl border border-stone-100 bg-white p-3 text-xs text-stone-500">Thinking…</p>}
        {assistantError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{assistantError}</p>}
        {!messages.length && <div className="pt-1"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">Try asking</p><div className="space-y-2">{(chatRole === "farmer" ? farmerPrompts : customerPrompts).map((prompt) => <button key={prompt} onClick={() => askAssistant(prompt)} className="block w-full rounded-xl border border-emerald-100 bg-white px-3 py-2.5 text-left text-[11px] font-medium leading-4 text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-50">{prompt}<ArrowRight size={12} className="float-right mt-0.5" /></button>)}</div></div>}
      </div>
      {assistantImage && <div className="flex items-center gap-2 border-t border-stone-100 px-3 pt-2"><img src={assistantImagePreview} alt="Crop upload preview" className="h-12 w-12 rounded-lg object-cover" /><span className="flex-1 truncate text-[10px] text-stone-500">{assistantImage.name}</span><button type="button" onClick={() => setAssistantImage(null)} aria-label="Remove image" className="text-stone-500"><X size={15} /></button></div>}
      <form onSubmit={(event) => { event.preventDefault(); askAssistant(chatInput); }} className="flex items-center gap-1.5 border-t border-stone-100 bg-white p-3">
        <label className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-stone-500 hover:bg-emerald-50 hover:text-emerald-800" title="Attach crop photo"><ImagePlus size={17} /><input type="file" accept="image/*" className="sr-only" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
            setAssistantError("Choose a JPEG, PNG, or WebP image up to 5 MB.");
            return;
          }
          setAssistantImage(file);
          setAssistantError("");
        }} /></label>
        <button type="button" onClick={startVoiceInput} aria-label="Ask by voice" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-emerald-50 hover:text-emerald-800"><Mic2 size={17} /></button>
        <input value={chatInput} onChange={(event) => setChatInput(event.target.value)} className="field min-w-0 rounded-full py-2.5 text-xs" placeholder={t.chatPlaceholder} />
        <button disabled={assistantBusy} type="submit" aria-label="Send message" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white transition hover:bg-emerald-800 disabled:opacity-60"><Send size={15} /></button>
      </form>
    </div>}

    {locationOpen && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-[2px]" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setLocationOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="location-title" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"><MapPin size={23} /></div>
        <h2 id="location-title" className="mt-5 font-display text-xl font-extrabold text-stone-900">{t.locationModalTitle}</h2><p className="mt-2 text-sm leading-6 text-stone-500">{t.locationModalText}</p>
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-3.5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm"><LocateFixed size={19} /></span><p className="text-xs font-medium leading-5 text-stone-600">{t.locationPreview}</p></div>
        <button onClick={enableLocation} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"><MapPin size={16} />{t.useLocation}</button><button onClick={() => setLocationOpen(false)} className="mt-2 w-full rounded-xl py-2.5 text-sm font-semibold text-stone-500 hover:bg-stone-50">{t.notNow}</button>
      </div>
    </div>}

    {toast && <div role="status" className="fixed bottom-24 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-xl border border-emerald-100 bg-white px-4 py-3 text-xs font-semibold text-emerald-900 shadow-xl sm:bottom-7"><BadgeCheck size={17} className="text-emerald-700" />{toast}</div>}
  </div></Localized>;
}

export default App;
