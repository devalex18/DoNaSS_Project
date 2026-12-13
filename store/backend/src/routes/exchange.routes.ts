import { Router } from 'express';
import { create, getById, list, lookup } from '../controllers/exchange.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createExchangeSchema,
  lookupExchangeSalesQuerySchema,
} from '../validators/exchange.validator';

const router = Router();

router.use(requireAuth);

router.get('/lookup', validate(lookupExchangeSalesQuerySchema, 'query'), lookup);
router.get('/', list);
router.get('/:id', getById);
router.post('/', validate(createExchangeSchema), create);

export default router;
