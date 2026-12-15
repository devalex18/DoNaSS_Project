import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Divider,
  Input,
  Select,
  Spinner,
} from '../../components/atoms';
import { Card, FormField } from '../../components/molecules';
import { PageHeader } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { createProduct, getProductById, updateProduct } from '../services/products.service';
import { DEPARTMENTS } from '../types/Product';

interface VariantFormRow {
  id?: number;
  size: string;
  color: string;
  stock: string;
}

export function ProductFormScreen() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);
  const productId = id ? Number(id) : null;

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState<string>('Damas');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [minStock, setMinStock] = useState('3');
  const [variants, setVariants] = useState<VariantFormRow[]>([
    { size: '', color: '', stock: '0' },
  ]);

  const [loadingProduct, setLoadingProduct] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditMode) return;
    if (!productId || !Number.isInteger(productId) || productId <= 0) {
      return;
    }

    let active = true;
    (async () => {
      try {
        const product = await getProductById(productId);
        if (!active) return;
        setSku(product.sku);
        setName(product.name);
        setDepartment(product.department ?? '');
        setBrand(product.brand ?? '');
        setCategory(product.category ?? '');
        setPrice(String(product.price));
        setMinStock(String(product.minStock));
        setVariants(
          product.variants.length > 0
            ? product.variants.map((v) => ({
                id: v.id,
                size: v.size,
                color: v.color,
                stock: String(v.stock),
              }))
            : [{ size: '', color: '', stock: '0' }]
        );
      } catch (err) {
        if (!active) return;
        setError(extractApiError(err).message);
      } finally {
        if (active) setLoadingProduct(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isEditMode, productId]);

  const handleVariantChange = (index: number, field: 'size' | 'color' | 'stock', value: string) => {
    setVariants((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleAddVariant = () => {
    setVariants((prev) => [...prev, { size: '', color: '', stock: '0' }]);
  };

  const handleRemoveVariant = (index: number) => {
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const parsedPrice = price.trim() === '' ? NaN : Number(price);
    const parsedMinStock = minStock.trim() === '' ? NaN : Number(minStock);

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError('El precio debe ser un número mayor a 0');
      return;
    }
    if (!Number.isInteger(parsedMinStock) || parsedMinStock < 0) {
      setError('El stock mínimo debe ser un entero mayor o igual a 0');
      return;
    }

    const parsedVariants = variants.map((v) => ({
      ...(v.id !== undefined ? { id: v.id } : {}),
      size: v.size.trim(),
      color: v.color.trim(),
      stock: v.stock.trim() === '' ? NaN : Number(v.stock),
    }));

    for (const v of parsedVariants) {
      if (!Number.isInteger(v.stock) || v.stock < 0) {
        setError('El stock de cada variante debe ser un entero mayor o igual a 0');
        return;
      }
    }

    setSubmitting(true);
    try {
      const commonFields = {
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        department: department.trim() ? department.trim() : null,
        brand: brand.trim() ? brand.trim() : null,
        category: category.trim() ? category.trim() : null,
        price: parsedPrice,
        minStock: parsedMinStock,
      };

      if (isEditMode && productId) {
        await updateProduct(productId, {
          ...commonFields,
          variants: parsedVariants,
        });
      } else {
        await createProduct({
          ...commonFields,
          variants: parsedVariants.map(({ size, color, stock }) => ({ size, color, stock })),
        });
      }

      navigate('/inventario');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (isEditMode && (!productId || !Number.isInteger(productId) || productId <= 0)) {
    return (
      <PageTemplate maxWidth="md">
        <Alert variant="error" message="ID de producto inválido" />
        <Button type="button" variant="outline" onClick={() => navigate('/inventario')}>
          Volver al inventario
        </Button>
      </PageTemplate>
    );
  }

  return (
    <PageTemplate maxWidth="md">
      <PageHeader
        title={isEditMode ? 'Editar producto' : 'Nuevo producto'}
        subtitle={
          isEditMode
            ? 'Actualiza los datos del producto, su precio o el inventario de sus variantes.'
            : 'Registra una prenda nueva con su SKU y combinaciones de talla y color.'
        }
      />

      <Card padding="lg">
        {loadingProduct ? (
          <div className="flex justify-center py-8">
            <Spinner size="md" label="Cargando producto..." />
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && <Alert variant="error" message={error} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="prod-sku" label="SKU" required>
                <Input
                  id="prod-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ej. DN-JNS-001"
                  maxLength={50}
                />
              </FormField>

              <FormField id="prod-name" label="Nombre de la prenda" required>
                <Input
                  id="prod-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Chamarra Mezclilla"
                  maxLength={100}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField id="prod-dept" label="Departamento">
                <Select
                  id="prod-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  <option value="">Sin departamento</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="prod-brand" label="Marca">
                <Input
                  id="prod-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Opcional"
                  maxLength={50}
                />
              </FormField>

              <FormField id="prod-cat" label="Categoría">
                <Input
                  id="prod-cat"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ej. Pantalones"
                  maxLength={50}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="prod-price" label="Precio (MXN)" required>
                <Input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="450.00"
                />
              </FormField>

              <FormField id="prod-min" label="Stock mínimo" required>
                <Input
                  id="prod-min"
                  type="number"
                  min="0"
                  step="1"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                />
              </FormField>
            </div>

            <Divider />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Variantes (Talla y Color)</h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddVariant}
                  leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Agregar variante
                </Button>
              </div>

              {variants.map((variant, index) => {
                const canRemove = variants.length > 1 && variant.id === undefined;
                return (
                  <Card
                    key={variant.id ?? `new-${index}`}
                    variant="subtle"
                    padding="sm"
                    className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
                  >
                    <FormField label="Talla" required>
                      <Input
                        type="text"
                        value={variant.size}
                        onChange={(e) => handleVariantChange(index, 'size', e.target.value)}
                        placeholder="Ej. M, 32"
                        maxLength={30}
                      />
                    </FormField>

                    <FormField label="Color" required>
                      <Input
                        type="text"
                        value={variant.color}
                        onChange={(e) => handleVariantChange(index, 'color', e.target.value)}
                        placeholder="Ej. Azul"
                        maxLength={30}
                      />
                    </FormField>

                    <FormField label="Stock" required>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.stock}
                        onChange={(e) => handleVariantChange(index, 'stock', e.target.value)}
                      />
                    </FormField>

                    <div className="flex justify-center sm:justify-end">
                      {canRemove ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          fullWidth
                          onClick={() => handleRemoveVariant(index)}
                          leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Quitar
                        </Button>
                      ) : (
                        <Badge variant={variant.id !== undefined ? 'info' : 'brand'} className="my-2">
                          {variant.id !== undefined ? 'Registrada' : 'Principal'}
                        </Badge>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button type="submit" loading={submitting} className="w-full sm:w-auto">
                {submitting
                  ? 'Guardando...'
                  : isEditMode
                    ? 'Guardar cambios'
                    : 'Registrar producto'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/inventario')}
                disabled={submitting}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
            </div>
          </form>
        )}
      </Card>
    </PageTemplate>
  );
}
