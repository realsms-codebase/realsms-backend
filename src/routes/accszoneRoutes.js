
const express = require("express");
const router = express.Router();

const {
    getCategories,
    getSubcategories,
    getListings,
    getListing,
} = require("../controllers/accszoneController");

const { protect } = require("../middleware/authMiddleware");

// ---------------- ACCSZONE ROUTES ----------------

// Get all categories
router.get("/categories", protect, getCategories);

// Get category subcategories
router.get(
    "/categories/:categoryId/subcategories",
    protect,
    getSubcategories
);

// Browse available account listings
router.get("/listings", protect, getListings);

// Get individual listing details
router.get("/listings/:slug", protect, getListing);

module.exports = router;
