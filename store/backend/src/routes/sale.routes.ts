import { Router } from 'express';
import {
  addPayment,
  create,
  deliver,
  getById,
  getCommission,
  getCommissionSummary,
  list,
  updateCommission,
} from '../controllers/sale.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  addPaymentSchema,
  commissionReportQuerySchema,
  createSaleSchema,
  listSalesQuerySchema,
  updateCommissionSchema,
} from '../validators/sale.validator';

const router = Router();

router.use(requireAuth);

router.get('/commission/settings', getCommission);
router.put('/commission/settings', validate(updateCommissionSchema), updateCommission);
router.get('/commission/report', validate(commissionReportQuerySchema, 'query'), getCommissionSummary);

router.get('/', validate(listSalesQuerySchema, 'query'), list);
router.get('/:id', getById);
router.post('/', validate(createSaleSchema), create);
router.post('/:id/payments', validate(addPaymentSchema), addPayment);
router.patch('/:id/deliver', deliver);

export default router;