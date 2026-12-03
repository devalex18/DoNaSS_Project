import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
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

  const inputClass =
    'w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none';

  if (isEditMode && (!productId || !Number.isInteger(productId) || productId <= 0)) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <Alert variant="error" message="ID de producto inválido" />
        <button
          type="button"
          onClick={() => navigate('/inventario')}
          className="cursor-pointer rounded-lg border border-brand bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-amber-50"
        >
          Volver al inventario
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          {isEditMode ? 'Editar producto' : 'Nuevo producto'}
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          {isEditMode
            ? 'Actualiza los datos del producto, su precio o el inventario de sus variantes.'
            : 'Registra una prenda nueva con su SKU y combinaciones de talla y color.'}
        </p>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
        {loadingProduct ? (
          <div className="py-8 text-center text-sm text-stone-600">Cargando producto...</div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && <Alert variant="error" message={error} />}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prod-sku" className="mb-1 block text-sm font-medium text-ink">
                  SKU *
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ej. DN-JNS-001"
                  maxLength={50}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prod-name" className="mb-1 block text-sm font-medium text-ink">
                  Nombre de la prenda *
                </label>
                <input
                  id="prod-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Chamarra Mezclilla"
                  maxLength={100}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prod-dept" className="mb-1 block text-sm font-medium text-ink">
                  Departamento
                </label>
                <select
                  id="prod-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Sin departamento</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-brand" className="mb-1 block text-sm font-medium text-ink">
                  Marca
                </label>
                <input
                  id="prod-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Opcional"
                  maxLength={50}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prod-cat" className="mb-1 block text-sm font-medium text-ink">
                  Categoría
                </label>
                <input
                  id="prod-cat"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Ej. Pantalones"
                  maxLength={50}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prod-price" className="mb-1 block text-sm font-medium text-ink">
                  Precio (MXN) *
                </label>
                <input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="450.00"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="prod-min" className="mb-1 block text-sm font-medium text-ink">
                  Stock mínimo *
                </label>
                <input
                  id="prod-min"
                  type="number"
                  min="0"
                  step="1"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <hr className="border-stone-200" />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Variantes (Talla y Color)</h2>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="cursor-pointer rounded-lg border border-brand bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-amber-50"
                >
                  + Agregar variante
                </button>
              </div>

              {variants.map((variant, index) => {
                const canRemove = variants.length > 1 && variant.id === undefined;
                return (
                  <div
                    key={variant.id ?? `new-${index}`}
                    className="grid grid-cols-1 gap-3 rounded-lg border border-stone-200 bg-stone-50 p-3 sm:grid-cols-4 sm:items-end"
                  >
                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink">Talla *</label>
                      <input
                        type="text"
                        value={variant.size}
                        onChange={(e) => handleVariantChange(index, 'size', e.target.value)}
                        placeholder="Ej. M, 32"
                        maxLength={30}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink">Color *</label>
                      <input
                        type="text"
                        value={variant.color}
                        onChange={(e) => handleVariantChange(index, 'color', e.target.value)}
                        placeholder="Ej. Azul"
                        maxLength={30}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-ink">Stock *</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.stock}
                        onChange={(e) => handleVariantChange(index, 'stock', e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      {canRemove ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(index)}
                          className="w-full cursor-pointer rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 hover:bg-red-100"
                        >
                          Quitar
                        </button>
                      ) : (
                        <span className="block py-2 text-center text-xs text-stone-500">
                          {variant.id !== undefined ? 'Registrada' : 'Principal'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <button
                type="submit"
                disabled={submitting}
                className="w-full cursor-pointer rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
              >
                {submitting
                  ? 'Guardando...'
                  : isEditMode
                    ? 'Guardar cambios'
                    : 'Registrar producto'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/inventario')}
                disabled={submitting}
                className="w-full cursor-pointer rounded-lg border border-brand bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-amber-50 sm:w-auto"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
