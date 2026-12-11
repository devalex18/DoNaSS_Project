import { Router } from 'express';
import { list, catalog, getById, create, update, deactivate, reactivate } from '../controllers/product.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/roles';
import { validate } from '../middlewares/validate';
import {
  createProductSchema,
  updateProductSchema,
  deactivateProductSchema,
  searchProductsQuerySchema,
  fullCatalogQuerySchema,
} from '../validators/product.validator';
import { ROLES } from '../config/constants';

const router = Router();

router.get('/', requireAuth, validate(searchProductsQuerySchema, 'query'), list);
router.get(
  '/catalog',
  requireAuth,
  requireRole(ROLES.ADMIN),
  validate(fullCatalogQuerySchema, 'query'),
  catalog
);
router.get('/:id', requireAuth, requireRole(ROLES.ADMIN), getById);
router.post('/', requireAuth, requireRole(ROLES.ADMIN), validate(createProductSchema), create);
router.patch('/:id', requireAuth, requireRole(ROLES.ADMIN), validate(updateProductSchema), update);
router.patch('/:id/deactivate', requireAuth, requireRole(ROLES.ADMIN), validate(deactivateProductSchema), deactivate);
router.patch('/:id/reactivate', requireAuth, requireRole(ROLES.ADMIN), reactivate);

export default router;