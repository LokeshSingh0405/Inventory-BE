const Product = require("../models/products.model.js");
const Op = require("sequelize").Op;

const getAllProducts = async (req, res) => {
  try {
    console.log("\n========== GET ALL PRODUCTS ==========");

    const category = req.query.category;
    let condition = category ? { category } : {};

    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : null;

   

    if (limit && limit > 0) {
      const offset = (page - 1) * limit;



      const products = await Product.findAndCountAll({
        where: condition,
        limit,
        offset,
      });



      return res.status(200).json({
        totalProduct: products.count,
        totalPages: Math.ceil(products.count / limit),
        currentPage: page,
        products: products.rows,
      });
    }

    const products = await Product.findAll({ where: condition });


 

    res.status(200).json({
      totalProduct: products.length,
      totalPages: 1,
      currentPage: 1,
      products,
    });

  } catch (err) {
    console.error("Error fetching products:", err);

    res.status(500).json({
      error: "Failed to fetch products",
      details: err.message,
    });
  }
};

const createProduct = async (req, res) => {
  try {


    const {
      name,
      sku,
      category,
      price,
      stock_quantity,
    } = req.body;


    if (price <= 0) {
      console.log("Invalid price");

      return res.status(400).json({
        message: "Price should be greater than 0",
      });
    }


    const alreadyExists = await Product.findOne({
      where: {
        sku: sku,
      },
    });


    if (alreadyExists) {
      return res.status(400).json({
        message: "SKU already exists",
      });
    }


    const newProduct = await Product.create({
      name,
      sku,
      category,
      price,
      stock_quantity,
    });


    const verifyProducts = await Product.findAll();



    res.status(201).json({
      message: "Product created successfully",
      product: newProduct,
    });

  } catch (error) {
    console.log("CREATE PRODUCT ERROR:", error);

    res.status(500).json({
      message: "Server error",
      details: error.message,
    });
  }
};

const getLowStockProducts = async (req, res) => {
  try {
    console.log("\n========== LOW STOCK PRODUCTS ==========");

    const products = await Product.findAll({
      where: {
        stock_quantity: {
          [Op.lt]: 10,
        },
      },
      order: [["stock_quantity", "ASC"]],
    });

    console.log(
      "Low Stock Products:",
      products.map((p) => p.toJSON())
    );

    res.status(200).json(products);

  } catch (error) {
    console.log("LOW STOCK ERROR:", error);

    res.status(500).json({
      message: "Server error",
      details: error.message,
    });
  }
};

module.exports = {
  getAllProducts,
  createProduct,
  getLowStockProducts,
};