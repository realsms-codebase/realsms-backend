const axios = require("axios");
const crypto = require("crypto");
const mongoose = require("mongoose");

const User = require("../models/User");
const Transaction = require("../models/Transaction");

const NOWPAYMENTS_API_KEY = process.env.NOWPAYMENTS_API_KEY;
const NOWPAYMENTS_IPN_SECRET = process.env.NOWPAYMENTS_IPN_SECRET;

const FRONTEND_URL = process.env.FRONTEND_URL;
const BACKEND_URL = process.env.BACKEND_URL;

// NGN value of 1 USD. Update this through your deployment
// environment whenever your funding exchange rate changes.
const NGN_PER_USD = Number(process.env.NGN_PER_USD);

// Sort webhook payload keys recursively for signature verification.
const sortObject = (value) => {
    if (Array.isArray(value)) {
        return value.map(sortObject);
    }

    if (value !== null && typeof value === "object") {
        return Object.keys(value)
            .sort()
            .reduce((result, key) => {
                result[key] = sortObject(value[key]);
                return result;
            }, {});
    }

    return value;
};

const verifyIPNSignature = (payload, signature) => {
    if (!NOWPAYMENTS_IPN_SECRET || !signature) {
        return false;
    }

    const sortedPayload = sortObject(payload);
    const payloadString = JSON.stringify(sortedPayload);

    const expectedSignature = crypto
        .createHmac("sha512", NOWPAYMENTS_IPN_SECRET)
        .update(payloadString)
        .digest("hex");

    const received = Buffer.from(signature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");

    return (
        received.length === expected.length &&
        crypto.timingSafeEqual(received, expected)
    );
};

// ======================================
// INITIALIZE NOWPAYMENTS INVOICE
// ======================================

// exports.initializePayment = async (req, res) => {
//     try {
//         const amount = Number(req.body.amount);

//         if (!Number.isFinite(amount) || amount < 1000 || amount > 500000) {
//             return res.status(400).json({
//                 message: "Funding amount must be between ₦1,000 and ₦500,000",
//             });
//         }

//         if (
//             !NOWPAYMENTS_API_KEY ||
//             !NOWPAYMENTS_IPN_SECRET ||
//             !Number.isFinite(NGN_PER_USD) ||
//             NGN_PER_USD <= 0
//         ) {
//             console.error("NOWPayments environment variables are missing");

//             return res.status(500).json({
//                 message: "USDT payment is currently unavailable",
//             });
//         }

//         const reference =
//             "NP_" + Date.now() + "_" + req.user._id;

//         // Convert NGN deposit amount to USD.
//         const usdAmount = Number(
//             (amount / NGN_PER_USD).toFixed(2)
//         );

//         if (usdAmount <= 0) {
//             return res.status(400).json({
//                 message: "Invalid payment amount",
//             });
//         }

//         // Save pending transaction before creating invoice.
//         const transaction = await Transaction.create({
//             user: req.user._id,
//             reference,
//             amount,
//             currency: "USDT",
//             exchangeRate: NGN_PER_USD,
//             provider: "NOWPAYMENTS",
//             status: "PENDING",
//         });

//         try {
//             const response = await axios.post(
//                 "https://api.nowpayments.io/v1/invoice",
//                 {
//                     price_amount: usdAmount,
//                     price_currency: "usd",
//                     pay_currency: "usdttrc20",
//                     order_id: reference,
//                     order_description: "RealSMS Wallet Funding",
//                     ipn_callback_url:
//                         `${BACKEND_URL}/api/nowpayments/ipn`,
//                     success_url:
//                         `${FRONTEND_URL}/fund-success`,
//                     cancel_url:
//                         `${FRONTEND_URL}/fund-cancel`,
//                 },
//                 {
//                     headers: {
//                         "x-api-key": NOWPAYMENTS_API_KEY,
//                         "Content-Type": "application/json",
//                     },
//                 }
//             );

//             const invoiceUrl = response.data.invoice_url;

//             if (!invoiceUrl) {
//                 throw new Error("NOWPayments invoice URL missing");
//             }

//             return res.json({
//                 message: "Payment invoice created",
//                 invoice_url: invoiceUrl,
//                 reference,
//                 amount,
//                 currency: "USDT",
//                 network: "TRC20",
//             });

//         } catch (error) {
//             // Mark transaction failed if invoice creation fails.
//             transaction.status = "FAILED";
//             await transaction.save();

//             throw error;
//         }

//     } catch (error) {
//         console.error(
//             "NOWPayments initialization error:",
//             error.response?.data || error.message
//         );

//         return res.status(500).json({
//             message:
//                 error.response?.data?.message ||
//                 "USDT payment initialization failed",
//         });
//     }
// };


exports.initializePayment = async (req, res) => {
    try {
        const amount = Number(req.body.amount);

        if (!Number.isFinite(amount) || amount < 1000 || amount > 500000) {
            return res.status(400).json({
                message: "Amount must be between ₦1,000 and ₦500,000",
            });
        }

        if (!NGN_PER_USD || !NOWPAYMENTS_API_KEY) {
            return res.status(500).json({
                message: "USDT payment is unavailable",
            });
        }

        const reference = `NP_${Date.now()}_${req.user._id}`;

        const usdAmount = Number(
            (amount / NGN_PER_USD).toFixed(2)
        );

        const transaction = await Transaction.create({
            user: req.user._id,
            reference,
            amount,
            currency: "USDT",
            exchangeRate: NGN_PER_USD,
            provider: "NOWPAYMENTS",
            status: "PENDING",
        });

        try {
            const response = await axios.post(
                "https://api.nowpayments.io/v1/payment",
                {
                    price_amount: usdAmount,
                    price_currency: "usd",
                    pay_currency: "usdttrc20",
                    order_id: reference,
                    order_description: "RealSMS Wallet Funding",
                    ipn_callback_url:
                        `${BACKEND_URL}/api/nowpayments/ipn`,
                },
                {
                    headers: {
                        "x-api-key": NOWPAYMENTS_API_KEY,
                        "Content-Type": "application/json",
                    },
                }
            );

            const payment = response.data;

            if (!payment.pay_address || !payment.pay_amount) {
                throw new Error("Payment address was not returned");
            }

            transaction.nowPaymentId = String(payment.payment_id);
            transaction.payAddress = payment.pay_address;
            transaction.payAmount = Number(payment.pay_amount);
            transaction.payCurrency = payment.pay_currency;

            await transaction.save();

            return res.json({
                success: true,
                reference,
                payment_id: payment.payment_id,
                pay_address: payment.pay_address,
                pay_amount: payment.pay_amount,
                pay_currency: payment.pay_currency,
                network: "TRC20",
                amount,
            });

        } catch (error) {
            transaction.status = "FAILED";
            await transaction.save();
            throw error;
        }

    } catch (error) {
        console.error(
            "NOWPayments error:",
            error.response?.data || error.message
        );

        return res.status(500).json({
            message: "Unable to initialize USDT payment",
        });
    }
};

// ======================================
// NOWPAYMENTS IPN WEBHOOK
// ======================================

exports.handleIPN = async (req, res) => {
    try {
        const signature = req.headers["x-nowpayments-sig"];
        const payment = req.body;

        // Verify webhook signature.
        if (!verifyIPNSignature(payment, signature)) {
            console.error("Invalid NOWPayments IPN signature");

            return res.status(401).json({
                message: "Invalid signature",
            });
        }

        const {
            payment_status,
            order_id,
            pay_currency,
            price_currency,
            price_amount,
        } = payment;

        if (!order_id) {
            return res.status(400).json({
                message: "Missing transaction reference",
            });
        }

        const transaction = await Transaction.findOne({
            reference: order_id,
            provider: "NOWPAYMENTS",
        });

        if (!transaction) {
            return res.status(404).json({
                message: "Transaction not found",
            });
        }

        // Prevent duplicate wallet credits.
        if (transaction.status === "SUCCESS") {
            return res.status(200).json({
                message: "Payment already processed",
            });
        }

        // Only finished payments can credit the wallet.
        if (payment_status !== "finished") {

            if (
                ["failed", "expired", "refunded"].includes(payment_status) &&
                transaction.status === "PENDING"
            ) {
                transaction.status = "FAILED";
                await transaction.save();
            }

            return res.status(200).json({
                message: "Payment not completed",
                status: payment_status,
            });
        }

        // Confirm the expected payment currency.
        if (
            String(pay_currency).toLowerCase() !== "usdttrc20" ||
            String(price_currency).toLowerCase() !== "usd"
        ) {
            return res.status(400).json({
                message: "Payment currency mismatch",
            });
        }

        // Check that the received invoice amount matches our record.
        const expectedUsd = Number(
            (transaction.amount / transaction.exchangeRate).toFixed(2)
        );

        if (
            !Number.isFinite(Number(price_amount)) ||
            Math.abs(Number(price_amount) - expectedUsd) > 0.01
        ) {
            return res.status(400).json({
                message: "Payment amount mismatch",
            });
        }

        // Use a database transaction to prevent duplicate credits
        // and keep wallet and transaction updates together.
        const session = await mongoose.startSession();

        try {
            await session.withTransaction(async () => {
                const updatedTransaction =
                    await Transaction.findOneAndUpdate(
                        {
                            _id: transaction._id,
                            status: "PENDING",
                        },
                        {
                            $set: {
                                status: "SUCCESS",
                            },
                        },
                        {
                            new: true,
                            session,
                        }
                    );

                if (!updatedTransaction) {
                    return;
                }

                await User.updateOne(
                    {
                        _id: transaction.user,
                    },
                    {
                        $inc: {
                            walletBalanceNGN: transaction.amount,
                        },
                    },
                    {
                        session,
                    }
                );
            });

        } finally {
            await session.endSession();
        }

        console.log(
            `NOWPayments processed: ${order_id}`
        );

        return res.status(200).json({
            message: "Payment notification processed",
        });

    } catch (error) {
        console.error(
            "NOWPayments IPN error:",
            error.response?.data || error.message
        );

        return res.status(500).json({
            message: "IPN processing failed",
        });
    }
};
