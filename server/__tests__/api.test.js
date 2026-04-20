const request = require('supertest');
const app = require('../app');
const CustomerService = require('../services/customer');
const QuestionService = require('../services/question');

jest.mock('../services/customer');
jest.mock('../services/question');

describe('API Core Flows', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('Customer Flow /api/customers', () => {
        
        it('POST /login - Happy Path', async () => {
             // Arrange
             const mockUser = { _id: '123', name: 'Test User', walletAddress: 'GABC1234567890123456789012' };
             CustomerService.getOne.mockResolvedValue(mockUser);
             
             // Act
             const res = await request(app)
                .post('/api/customers/login')
                .send({ walletAddress: 'GABC1234567890123456789012' })
                .set('Accept', 'application/json');

             // Assert
             expect(res.statusCode).toEqual(200);
             expect(res.body.message).toBe('Login successful!');
             expect(res.body.user).toEqual(mockUser);
             expect(CustomerService.getOne).toHaveBeenCalledWith({ walletAddress: 'GABC1234567890123456789012' });
        });

        it('POST /login - Failure Path (Wallet Not Found)', async () => {
            // Arrange
            CustomerService.getOne.mockResolvedValue(null);
            
            // Act
            const res = await request(app)
               .post('/api/customers/login')
               .send({ walletAddress: 'GXYZ1234567890123456789012' })
               .set('Accept', 'application/json');

            // Assert
            expect(res.statusCode).toEqual(401);
            expect(res.body.result).toBe('error');
            expect(res.body.desc).toBe('Wallet address not found. Please sign up first.');
       });

       it('POST /login - Failure Path (Validation Error - Missing Wallet)', async () => {
           // Act
           const res = await request(app)
               .post('/api/customers/login')
               .send({})
               .set('Accept', 'application/json');

           // Assert
           expect(res.statusCode).toEqual(422);
           expect(res.body.desc).toBe('Validation failed');
       });

    });

    describe('Question Flow /api/questions', () => {
        
        it('POST / - Happy Path (Create Question)', async () => {
            // Arrange
            const productData = {
                productName: 'Test Product',
                productDescription: 'A good product',
                productImageUrl: 'http://test.com/img.png',
                isOrderIdTracking: false,
                questions: [{ type: 'SHORT', q: 'How is it?' }]
            };
            
            QuestionService.existsByProduct.mockResolvedValue(false);
            QuestionService.build.mockReturnValue(productData);
            QuestionService.create.mockResolvedValue({ _id: 'Q1', ...productData });

            // Act
            const res = await request(app)
                .post('/api/questions')
                .send(productData)
                .set('Accept', 'application/json');

            // Assert
            expect(res.statusCode).toEqual(201);
            expect(res.body.message).toBe('Question set created successfully!');
            expect(res.body.data._id).toBe('Q1');
            expect(QuestionService.existsByProduct).toHaveBeenCalledWith('Test Product');
            expect(QuestionService.create).toHaveBeenCalled();
        });

        it('POST / - Failure Path (Duplicate Product Name)', async () => {
            // Arrange
            const productData = {
                productName: 'Existing Product',
                productDescription: 'A good product',
                productImageUrl: 'http://test.com/img.png',
                isOrderIdTracking: false,
                questions: [{ type: 'SHORT', q: 'How is it?' }]
            };
            
            QuestionService.existsByProduct.mockResolvedValue(true);

            // Act
            const res = await request(app)
                .post('/api/questions')
                .send(productData)
                .set('Accept', 'application/json');

            // Assert
            expect(res.statusCode).toEqual(409);
            expect(res.body.result).toBe('error');
            expect(res.body.desc).toContain('already exists');
        });

        it('POST / - Failure Path (Validation Error - Invalid URL)', async () => {
            // Arrange
            const productData = {
                productName: 'Test Product',
                productDescription: 'A good product',
                productImageUrl: 'not-a-url', // Invalid
                isOrderIdTracking: false,
                questions: [{ type: 'SHORT', q: 'How is it?' }]
            };
            
            // Act
            const res = await request(app)
                .post('/api/questions')
                .send(productData)
                .set('Accept', 'application/json');

            // Assert
            expect(res.statusCode).toEqual(422);
            expect(res.body.errors).toContain('productImageUrl must be a valid URL (http/https)');
        });

    });

});
