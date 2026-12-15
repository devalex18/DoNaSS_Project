import { Router } from 'express';
import {
  addPayment,
  create,
  deliver,
  getById,
  getCommission,
  getCommissionSummary,
  list,
  registerTracking,
  updateCommission,
} from '../controllers/sale.controller';
import { ROLES } from '../config/constants';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/roles';
import { validate } from '../middlewares/validate';
import {
  addPaymentSchema,
  commissionReportQuerySchema,
  createSaleSchema,
  listSalesQuerySchema,
  registerTrackingSchema,
  updateCommissionSchema,
} from '../validators/sale.validator';

const router = Router();

router.use(requireAuth);

router.get('/commission/settings', requireRole(ROLES.ADMIN), getCommission);
router.put(
  '/commission/settings',
  requireRole(ROLES.ADMIN),
  validate(updateCommissionSchema),
  updateCommission
);
router.get(
  '/commission/report',
  requireRole(ROLES.ADMIN),
  validate(commissionReportQuerySchema, 'query'),
  getCommissionSummary
);

router.get('/', validate(listSalesQuerySchema, 'query'), list);
router.get('/:id', getById);
router.post('/', validate(createSaleSchema), create);
router.post('/:id/payments', validate(addPaymentSchema), addPayment);
router.patch('/:id/deliver', deliver);
router.patch('/:id/tracking', validate(registerTrackingSchema), registerTracking);

export default router;