const request = require('supertest');

// Mock the Product model before app is loaded so no real DB connection is made
jest.mock('../src/models/products.model.js', () => ({
  findAll: jest.fn(),
  findOne: jest.fn(),
  findAndCountAll: jest.fn(),
  create: jest.fn(),
}));

const app = require('../src/app');
const Product = require('../src/models/products.model.js');

describe('Product API - Routes & Controllers', () => {

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // GET /  — Health check route
  // ============================================================
  describe('GET /', () => {
    it('should return 200 with "Server is running"', async () => {
      const res = await request(app).get('/');

      expect(res.status).toBe(200);
      expect(res.text).toBe('Server is running');
    });
  });

  // ============================================================
  // GET /listAllProducts  — getAllProducts controller
  // ============================================================
  describe('GET /listAllProducts', () => {

    it('should return all products when no query params are provided', async () => {
      const mockProducts = [
        { id: 1, name: 'Laptop', sku: 'LAP-001', category: 'Electronics', price: '999.99', stock_quantity: 50 },
        { id: 2, name: 'T-Shirt', sku: 'TSH-001', category: 'Clothing', price: '29.99', stock_quantity: 100 },
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      const res = await request(app).get('/listAllProducts');

      expect(res.status).toBe(200);
      expect(res.body.totalProduct).toBe(2);
      expect(res.body.totalPages).toBe(1);
      expect(res.body.currentPage).toBe(1);
      expect(res.body.products).toHaveLength(2);
      expect(Product.findAll).toHaveBeenCalledWith({ where: {} });
      expect(Product.findAndCountAll).not.toHaveBeenCalled();
    });

    it('should return 200 with empty list when no products exist', async () => {
      Product.findAll.mockResolvedValue([]);

      const res = await request(app).get('/listAllProducts');

      expect(res.status).toBe(200);
      expect(res.body.totalProduct).toBe(0);
      expect(res.body.totalPages).toBe(1);
      expect(res.body.currentPage).toBe(1);
      expect(res.body.products).toHaveLength(0);
    });

    it('should filter products by category', async () => {
      const mockProducts = [
        { id: 1, name: 'Laptop', sku: 'LAP-001', category: 'Electronics', price: '999.99', stock_quantity: 20 },
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      const res = await request(app).get('/listAllProducts?category=Electronics');

      expect(res.status).toBe(200);
      expect(res.body.products).toHaveLength(1);
      expect(Product.findAll).toHaveBeenCalledWith({ where: { category: 'Electronics' } });
    });

    it('should return paginated results on page 1 with correct totalPages', async () => {
      Product.findAndCountAll.mockResolvedValue({
        count: 10,
        rows: [
          { id: 1, name: 'Laptop', sku: 'LAP-001', category: 'Electronics', price: '999.99', stock_quantity: 50 },
          { id: 2, name: 'T-Shirt', sku: 'TSH-001', category: 'Clothing', price: '29.99', stock_quantity: 100 },
        ],
      });

      const res = await request(app).get('/listAllProducts?page=1&limit=2');

      expect(res.status).toBe(200);
      expect(res.body.totalProduct).toBe(10);
      expect(res.body.totalPages).toBe(5);
      expect(res.body.currentPage).toBe(1);
      expect(res.body.products).toHaveLength(2);
      expect(Product.findAndCountAll).toHaveBeenCalledWith({ where: {}, limit: 2, offset: 0 });
    });

    it('should calculate correct offset for page 2', async () => {
      Product.findAndCountAll.mockResolvedValue({ count: 20, rows: [] });

      const res = await request(app).get('/listAllProducts?page=2&limit=5');

      expect(res.status).toBe(200);
      expect(res.body.currentPage).toBe(2);
      expect(Product.findAndCountAll).toHaveBeenCalledWith({ where: {}, limit: 5, offset: 5 });
    });

    it('should calculate correct offset for page 3', async () => {
      Product.findAndCountAll.mockResolvedValue({ count: 30, rows: [] });

      await request(app).get('/listAllProducts?page=3&limit=10');

      expect(Product.findAndCountAll).toHaveBeenCalledWith({ where: {}, limit: 10, offset: 20 });
    });

    it('should apply category filter together with pagination', async () => {
      Product.findAndCountAll.mockResolvedValue({ count: 3, rows: [] });

      const res = await request(app).get('/listAllProducts?category=Electronics&page=1&limit=3');

      expect(res.status).toBe(200);
      expect(Product.findAndCountAll).toHaveBeenCalledWith({
        where: { category: 'Electronics' },
        limit: 3,
        offset: 0,
      });
    });

    it('should default to page 1 when only limit is provided', async () => {
      Product.findAndCountAll.mockResolvedValue({ count: 5, rows: [] });

      const res = await request(app).get('/listAllProducts?limit=2');

      expect(res.body.currentPage).toBe(1);
      expect(Product.findAndCountAll).toHaveBeenCalledWith({ where: {}, limit: 2, offset: 0 });
    });

    it('should use findAll (no pagination) when limit is 0', async () => {
      Product.findAll.mockResolvedValue([]);

      await request(app).get('/listAllProducts?limit=0');

      expect(Product.findAll).toHaveBeenCalled();
      expect(Product.findAndCountAll).not.toHaveBeenCalled();
    });

    it('should return 500 when database throws an error', async () => {
      Product.findAll.mockRejectedValue(new Error('DB connection failed'));

      const res = await request(app).get('/listAllProducts');

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to fetch products');
      expect(res.body.details).toBe('DB connection failed');
    });

    it('should return 500 when findAndCountAll throws an error', async () => {
      Product.findAndCountAll.mockRejectedValue(new Error('Query timeout'));

      const res = await request(app).get('/listAllProducts?limit=5');

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to fetch products');
      expect(res.body.details).toBe('Query timeout');
    });
  });

  // ============================================================
  // POST /create/product  — createProduct controller
  // ============================================================
  describe('POST /create/product', () => {

    const validProduct = {
      name: 'New Laptop',
      sku: 'LAP-001',
      category: 'Electronics',
      price: 999.99,
      stock_quantity: 50,
    };

    it('should create a product and return 201 with the created product', async () => {
      Product.findOne.mockResolvedValue(null);
      Product.create.mockResolvedValue({ id: 1, ...validProduct });
      Product.findAll.mockResolvedValue([{ id: 1, ...validProduct }]);

      const res = await request(app).post('/create/product').send(validProduct);

      expect(res.status).toBe(201);
      expect(res.body.message).toBe('Product created successfully');
      expect(res.body.product).toMatchObject({ name: 'New Laptop', sku: 'LAP-001' });
    });

    it('should call findOne to check for duplicate SKU before creating', async () => {
      Product.findOne.mockResolvedValue(null);
      Product.create.mockResolvedValue({ id: 1, ...validProduct });
      Product.findAll.mockResolvedValue([]);

      await request(app).post('/create/product').send(validProduct);

      expect(Product.findOne).toHaveBeenCalledWith({ where: { sku: 'LAP-001' } });
    });

    it('should call Product.create with the correct payload', async () => {
      Product.findOne.mockResolvedValue(null);
      Product.create.mockResolvedValue({ id: 1, ...validProduct });
      Product.findAll.mockResolvedValue([]);

      await request(app).post('/create/product').send(validProduct);

      expect(Product.create).toHaveBeenCalledWith({
        name: 'New Laptop',
        sku: 'LAP-001',
        category: 'Electronics',
        price: 999.99,
        stock_quantity: 50,
      });
    });

    it('should return 400 when price is exactly 0', async () => {
      const res = await request(app)
        .post('/create/product')
        .send({ ...validProduct, price: 0 });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Price should be greater than 0');
      expect(Product.findOne).not.toHaveBeenCalled();
      expect(Product.create).not.toHaveBeenCalled();
    });

    it('should return 400 when price is negative', async () => {
      const res = await request(app)
        .post('/create/product')
        .send({ ...validProduct, price: -10 });

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('Price should be greater than 0');
      expect(Product.create).not.toHaveBeenCalled();
    });

    it('should return 400 when SKU already exists in the database', async () => {
      Product.findOne.mockResolvedValue({ id: 5, sku: 'LAP-001', name: 'Existing Laptop' });

      const res = await request(app).post('/create/product').send(validProduct);

      expect(res.status).toBe(400);
      expect(res.body.message).toBe('SKU already exists');
      expect(Product.create).not.toHaveBeenCalled();
    });

    it('should return 500 when database error occurs during SKU check', async () => {
      Product.findOne.mockRejectedValue(new Error('DB lookup failed'));

      const res = await request(app).post('/create/product').send(validProduct);

      expect(res.status).toBe(500);
      expect(res.body.message).toBe('Server error');
      expect(res.body.details).toBe('DB lookup failed');
    });

    it('should return 500 when database error occurs during product creation', async () => {
      Product.findOne.mockResolvedValue(null);
      Product.create.mockRejectedValue(new Error('Insert failed'));

      const res = await request(app).post('/create/product').send(validProduct);

      expect(res.status).toBe(500);
      expect(res.body.message).toBe('Server error');
      expect(res.body.details).toBe('Insert failed');
    });
  });

  // ============================================================
  // GET /products/low-stock  — getLowStockProducts controller
  // ============================================================
  describe('GET /products/low-stock', () => {

    const makeMockProduct = (data) => ({ ...data, toJSON: () => data });

    it('should return all products with stock_quantity below 10', async () => {
      const mockProducts = [
        makeMockProduct({ id: 3, name: 'Widget', sku: 'WGT-001', category: 'Parts', price: '5.99', stock_quantity: 2 }),
        makeMockProduct({ id: 7, name: 'Gadget', sku: 'GDG-001', category: 'Electronics', price: '19.99', stock_quantity: 7 }),
      ];
      Product.findAll.mockResolvedValue(mockProducts);

      const res = await request(app).get('/products/low-stock');

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    it('should return empty array when all products are sufficiently stocked', async () => {
      Product.findAll.mockResolvedValue([]);

      const res = await request(app).get('/products/low-stock');

      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });

    it('should query with stock_quantity < 10 ordered ascending by stock_quantity', async () => {
      Product.findAll.mockResolvedValue([]);

      await request(app).get('/products/low-stock');

      expect(Product.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          order: [['stock_quantity', 'ASC']],
        })
      );
    });

    it('should query using the Op.lt operator (stock_quantity < 10)', async () => {
      Product.findAll.mockResolvedValue([]);
      const { Op } = require('sequelize');

      await request(app).get('/products/low-stock');

      const callArg = Product.findAll.mock.calls[0][0];
      expect(callArg.where.stock_quantity).toHaveProperty([Op.lt], 10);
    });

    it('should return 500 when database throws an error', async () => {
      Product.findAll.mockRejectedValue(new Error('DB timeout'));

      const res = await request(app).get('/products/low-stock');

      expect(res.status).toBe(500);
      expect(res.body.message).toBe('Server error');
      expect(res.body.details).toBe('DB timeout');
    });

    it('should return a single low-stock product correctly', async () => {
      Product.findAll.mockResolvedValue([
        makeMockProduct({ id: 1, name: 'Rare Part', sku: 'RRP-001', category: 'Parts', price: '49.99', stock_quantity: 1 }),
      ]);

      const res = await request(app).get('/products/low-stock');

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
    });
  });
});
