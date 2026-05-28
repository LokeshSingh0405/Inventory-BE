const express = require('express');
const cors = require('cors');
const app = express();

app.use(express.json());
const corsOptions = {
  origin: 'http://localhost:4200', 
  methods: ['GET', 'POST', 'PUT', 'DELETE'], 
  allowedHeaders: ['Content-Type', 'Authorization'], 
  credentials: true
};
app.use(cors(corsOptions));

const { getAllProducts, createProduct, getLowStockProducts } = require('./controllers/product.controller');

app.get('/', (req, res) => {
  res.send('Server is running');
});

app.get('/listAllProducts', getAllProducts);
app.post('/create/product', createProduct);
app.get('/products/low-stock', getLowStockProducts);

module.exports = app;
