const express = require("express");
const router = express.Router();

const {
    initializePayment,
    handleIPN,
} = require("../controllers/nowpaymentsController");

const { protect } = require("../middleware/authMiddleware");

// Authenticated invoice creation
router.post("/init", protect, initializePayment);

// Public webhook: authentication is handled by IPN signature verification
router.post("/ipn", handleIPN);

module.exports = router;
