
const accszoneService = require("../services/accszoneService");

// Reusable error handler
const handleError = (res, error) => {
    console.error("AccsZone Controller Error:", {
        message: error.message,
        code: error.code,
        status: error.status,
    });

    return res.status(error.status || 500).json({
        success: false,
        error_code: error.code || "accszone_error",
        message: error.message || "Something went wrong",
    });
};

// GET ACCSZONE CATEGORIES
exports.getCategories = async (req, res) => {
    try {
        const response = await accszoneService.getCategories({
            page: req.query.page || 1,
            per_page: 100,
        });

        return res.status(200).json(response);
    } catch (error) {
        return handleError(res, error);
    }
};

// GET SUBCATEGORIES
exports.getSubcategories = async (req, res) => {
    try {
        const { categoryId } = req.params;

        const response = await accszoneService.getSubcategories(
            categoryId,
            {
                page: req.query.page || 1,
                per_page: 100,
            }
        );

        return res.status(200).json(response);
    } catch (error) {
        return handleError(res, error);
    }
};

// GET LISTINGS
exports.getListings = async (req, res) => {
    try {
        const params = {
            page: req.query.page || 1,
            per_page: 100,
        };

        if (req.query.category_id) {
            params.category_id = req.query.category_id;
        }

        if (req.query.subcategory_id) {
            params.subcategory_id = req.query.subcategory_id;
        }

        if (req.query.search) {
            params.search = req.query.search;
        }

        if (req.query.include) {
            params.include = req.query.include;
        }

        const response = await accszoneService.getListings(params);

        return res.status(200).json(response);
    } catch (error) {
        return handleError(res, error);
    }
};

// GET SINGLE LISTING
exports.getListing = async (req, res) => {
    try {
        const { slug } = req.params;

        const response = await accszoneService.getListing(slug);

        return res.status(200).json(response);
    } catch (error) {
        return handleError(res, error);
    }
};
