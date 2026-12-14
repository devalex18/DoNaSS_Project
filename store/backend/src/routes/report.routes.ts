import { Router } from 'express';
import { getSalesReportController } from '../controllers/report.controller';
import { requireAuth } from '../middlewares/auth';

const router = Router();

router.get('/sales', requireAuth, getSalesReportController);

export default router;