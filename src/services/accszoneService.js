const axios = require("axios");

const ACCSZONE_API_URL = process.env.ACCSZONE_API_URL;
const ACCSZONE_API_KEY = process.env.ACCSZONE_API_KEY;

const accszoneApi = axios.create({
    baseURL: ACCSZONE_API_URL,
    headers: {
        "X-API-Key": ACCSZONE_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
    },
    timeout: 30000,
});

// Generic API request handler
const request = async (method, endpoint, data = null, params = {}) => {
    try {
        const response = await accszoneApi({
            method,
            url: endpoint,
            data,
            params,
        });

        return response.data;
    } catch (error) {
        const response = error.response;

        console.error("AccsZone API Error:", {
            status: response?.status,
            errorCode: response?.data?.error_code,
            requestId: response?.headers?.["x-request-id"],
        });

        const apiError = new Error(
            response?.data?.message || error.message || "AccsZone request failed"
        );

        apiError.status = response?.status || 500;
        apiError.code = response?.data?.error_code || "accszone_error";
        apiError.retryAfter = response?.headers?.["retry-after"];

        throw apiError;
    }
};

// User profile
const getProfile = () =>
    request("GET", "/user/profile");

// Account balance
const getBalance = () =>
    request("GET", "/user/balance");

// Categories
const getCategories = (params = {}) =>
    request("GET", "/categories", null, params);

// Subcategories
const getSubcategories = (categoryId, params = {}) =>
    request("GET", `/categories/${encodeURIComponent(categoryId)}/subcategories`, null, params);

// Listings
const getListings = (params = {}) =>
    request("GET", "/listings", null, params);

// Listing details
const getListing = (slug) =>
    request("GET", `/listings/${encodeURIComponent(slug)}`);

// Purchase
const purchase = (data) =>
    request("POST", "/purchase", data);

// Orders
const getOrders = (params = {}) =>
    request("GET", "/orders", null, params);

// Order details
const getOrder = (orderId) =>
    request("GET", `/orders/${encodeURIComponent(orderId)}`);

// Promo validation
const validatePromo = (data) =>
    request("POST", "/promo/validate", data);

module.exports = {
    getProfile,
    getBalance,
    getCategories,
    getSubcategories,
    getListings,
    getListing,
    purchase,
    getOrders,
    getOrder,
    validatePromo,
};
