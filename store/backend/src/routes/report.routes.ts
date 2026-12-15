import { Router } from 'express';
import { ROLES } from '../config/constants';
import { getSalesReportController } from '../controllers/report.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/roles';

const router = Router();

router.get('/sales', requireAuth, requireRole(ROLES.ADMIN), getSalesReportController);

export default router;