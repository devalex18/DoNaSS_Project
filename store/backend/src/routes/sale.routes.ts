import { Router } from 'express';
import { create, getById, list } from '../controllers/sale.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { createSaleSchema } from '../validators/sale.validator';

const router = Router();

router.use(requireAuth);

router.get('/', list);
router.get('/:id', getById);
router.post('/', validate(createSaleSchema), create);

export default router;