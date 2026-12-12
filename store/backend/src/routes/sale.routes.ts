import { Router } from 'express';
import { addPayment, create, deliver, getById, list } from '../controllers/sale.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  addPaymentSchema,
  createSaleSchema,
  listSalesQuerySchema,
} from '../validators/sale.validator';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listSalesQuerySchema, 'query'), list);
router.get('/:id', getById);
router.post('/', validate(createSaleSchema), create);
router.post('/:id/payments', validate(addPaymentSchema), addPayment);
router.patch('/:id/deliver', deliver);

export default router;