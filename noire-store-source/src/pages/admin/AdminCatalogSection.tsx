import React, { useEffect, useState } from 'react';
import { Edit3, ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiFetch, ApiError } from '../../lib/api.ts';
import type { Category } from '../../lib/types.ts';
import {
  formatJalaliDate,
  formatToman,
  toPersianDigits,
  utcIsoToJalaliInputString,
} from '../../shared/jalali.ts';

export interface AdminCatalogVariant {
  id: number;
  sku: string;
  titleFa: string;
  colorNameFa: string;
  colorHex: string;
  sizeLabelFa: string;
  priceDeltaToman: number;
  isActive: boolean;
  stockQuantity: number;
  reservedQuantity: number;
  availableStock: number;
  lowStockThreshold: number;
}

export interface AdminCatalogProduct {
  id: number;
  categoryId: number;
  slug: string;
  sku: string;
  titleFa: string;
  subtitleFa: string;
  descriptionFa: string;
  materialFa: string;
  basePriceToman: number;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
  isFeatured: boolean;
  isActive: boolean;
  images: Array<{ id: number; url: string; altFa?: string; isPrimary?: boolean }>;
  variants: AdminCatalogVariant[];
}

interface EditProductDraft {
  id: number;
  categoryId: number;
  slug: string;
  sku: string;
  titleFa: string;
  subtitleFa: string;
  descriptionFa: string;
  materialFa: string;
  basePriceToman: number;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  jalaliDiscountStart: string;
  jalaliDiscountEnd: string;
  isFeatured: boolean;
  isActive: boolean;
  images: Array<{ url: string; altFa: string; isPrimary: boolean }>;
  newImageUrl: string;
}

interface Props {
  categories: Category[];
  products: AdminCatalogProduct[];
  canWriteProducts: boolean;
  canWriteCategories: boolean;
  canWriteInventory: boolean;
  onRefresh: () => Promise<void>;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

function buildEditDraft(p: AdminCatalogProduct): EditProductDraft {
  const imgs =
    p.images.length > 0
      ? p.images.map((img, idx) => ({
          url: img.url,
          altFa: img.altFa || p.titleFa,
          isPrimary: img.isPrimary ?? idx === 0,
        }))
      : [
          {
            url: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
            altFa: p.titleFa,
            isPrimary: true,
          },
        ];
  return {
    id: p.id,
    categoryId: p.categoryId,
    slug: p.slug,
    sku: p.sku,
    titleFa: p.titleFa,
    subtitleFa: p.subtitleFa,
    descriptionFa: p.descriptionFa,
    materialFa: p.materialFa,
    basePriceToman: p.basePriceToman,
    discountType: p.discountType,
    discountValue: p.discountValue,
    jalaliDiscountStart: p.discountStartsAt
      ? utcIsoToJalaliInputString(p.discountStartsAt)
      : '',
    jalaliDiscountEnd: p.discountEndsAt ? utcIsoToJalaliInputString(p.discountEndsAt) : '',
    isFeatured: p.isFeatured,
    isActive: p.isActive,
    images: imgs,
    newImageUrl: '',
  };
}

export function AdminCatalogSection({
  categories,
  products,
  canWriteProducts,
  canWriteCategories,
  canWriteInventory,
  onRefresh,
  notify,
}: Props) {
  const [subTab, setSubTab] = useState<'products' | 'inventory' | 'categories'>('products');
  const [showNewProd, setShowNewProd] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [newProd, setNewProd] = useState({
    categoryId: categories[0]?.id || 1,
    slug: '',
    sku: '',
    titleFa: '',
    subtitleFa: '',
    descriptionFa: '',
    materialFa: '',
    basePriceToman: 1500000,
    discountType: 'none' as 'none' | 'percent' | 'fixed',
    discountValue: 0,
    isFeatured: false,
    isActive: true,
    imageUrl: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
    variantTitleFa: 'استاندارد',
    variantColorNameFa: 'طلایی',
    variantColorHex: '#B5945B',
    variantSizeLabelFa: 'تک‌سایز',
    initialStock: 10,
  });

  const [newCat, setNewCat] = useState({
    parentId: null as number | null,
    slug: '',
    nameFa: '',
    descriptionFa: '',
    imageUrl: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
    sortOrder: categories.length + 1,
  });

  const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({});
  const [thresholdDrafts, setThresholdDrafts] = useState<Record<number, number>>({});

  const [editDraft, setEditDraft] = useState<EditProductDraft | null>(null);
  const [variantDrafts, setVariantDrafts] = useState<Record<number, AdminCatalogVariant>>({});
  const [newVariantForm, setNewVariantForm] = useState({
    sku: '',
    titleFa: '',
    colorNameFa: 'طلایی',
    colorHex: '#B5945B',
    sizeLabelFa: 'تک‌سایز',
    priceDeltaToman: 0,
    stockQuantity: 5,
    lowStockThreshold: 3,
  });

  const [confirmDeleteProdId, setConfirmDeleteProdId] = useState<number | null>(null);
  const [confirmDeleteVariant, setConfirmDeleteVariant] = useState<{
    variantId: number;
    isLastVariant: boolean;
  } | null>(null);

  const editingProductObj = editDraft
    ? products.find((p) => p.id === editDraft.id) || null
    : null;

  useEffect(() => {
    if (editingProductObj) {
      const map: Record<number, AdminCatalogVariant> = {};
      for (const v of editingProductObj.variants) {
        map[v.id] = { ...v };
      }
      setVariantDrafts(map);
    }
  }, [editingProductObj]);

  const openFullEditor = (p: AdminCatalogProduct) => {
    setSubTab('products');
    setEditDraft(buildEditDraft(p));
    setNewVariantForm({
      sku: `${p.sku}-V${p.variants.length + 1}`,
      titleFa: '',
      colorNameFa: 'طلایی',
      colorHex: '#B5945B',
      sizeLabelFa: 'تک‌سایز',
      priceDeltaToman: 0,
      stockQuantity: 5,
      lowStockThreshold: 3,
    });
  };

  const handleImageUpload = async (
    file: File,
    onSuccess: (url: string) => void
  ) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ url: string }>('/api/admin/uploads', {
        method: 'POST',
        body: formData,
      });
      onSuccess(res.url);
      notify('تصویر با موفقیت بارگذاری شد.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'بارگذاری تصویر ناموفق بود.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          ...newProd,
          categoryId: Number(newProd.categoryId),
          basePriceToman: Number(newProd.basePriceToman),
          discountValue: Number(newProd.discountValue),
          initialStock: Number(newProd.initialStock),
        }),
      });
      notify('محصول جدید ایجاد شد.', 'success');
      setShowNewProd(false);
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ایجاد محصول انجام نشد.', 'error');
    }
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    try {
      await apiFetch(`/api/admin/products/${editDraft.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          categoryId: Number(editDraft.categoryId),
          slug: editDraft.slug.trim().toLowerCase(),
          sku: editDraft.sku.trim().toUpperCase(),
          titleFa: editDraft.titleFa,
          subtitleFa: editDraft.subtitleFa,
          descriptionFa: editDraft.descriptionFa,
          materialFa: editDraft.materialFa,
          basePriceToman: Number(editDraft.basePriceToman),
          discountType: editDraft.discountType,
          discountValue:
            editDraft.discountType === 'none' ? 0 : Number(editDraft.discountValue || 0),
          jalaliDiscountStart:
            editDraft.discountType === 'none'
              ? null
              : editDraft.jalaliDiscountStart.trim() || null,
          jalaliDiscountEnd:
            editDraft.discountType === 'none'
              ? null
              : editDraft.jalaliDiscountEnd.trim() || null,
          isFeatured: editDraft.isFeatured,
          isActive: editDraft.isActive,
          images: editDraft.images,
        }),
      });
      notify('تمام تغییرات محصول ذخیره شد.', 'success');
      setEditDraft(null);
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ویرایش محصول انجام نشد.', 'error');
    }
  };

  const handleClearProductDiscount = async (productId: number) => {
    try {
      await apiFetch(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ clearDiscount: true }),
      });
      if (editDraft && editDraft.id === productId) {
        setEditDraft({
          ...editDraft,
          discountType: 'none',
          discountValue: 0,
          jalaliDiscountStart: '',
          jalaliDiscountEnd: '',
        });
      }
      notify('تخفیف محصول بلافاصله حذف شد.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'حذف تخفیف انجام نشد.', 'error');
    }
  };

  const handleDeleteProduct = async (productId: number) => {
    try {
      await apiFetch(`/api/admin/products/${productId}`, { method: 'DELETE' });
      setConfirmDeleteProdId(null);
      if (editDraft?.id === productId) setEditDraft(null);
      notify('محصول به‌طور کامل از فروشگاه و انبار حذف شد.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'حذف محصول انجام نشد.', 'error');
    }
  };

  const handleSaveVariant = async (v: AdminCatalogVariant) => {
    try {
      await apiFetch(`/api/admin/variants/${v.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          sku: v.sku.trim().toUpperCase(),
          titleFa: v.titleFa,
          colorNameFa: v.colorNameFa,
          colorHex: v.colorHex,
          sizeLabelFa: v.sizeLabelFa,
          priceDeltaToman: Number(v.priceDeltaToman),
          isActive: v.isActive,
          stockQuantity: Number(v.stockQuantity),
          lowStockThreshold: Number(v.lowStockThreshold),
        }),
      });
      notify(`تنوع «${v.titleFa}» به‌روزرسانی شد.`, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ذخیره تنوع انجام نشد.', 'error');
    }
  };

  const handleCreateVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    try {
      await apiFetch(`/api/admin/products/${editDraft.id}/variants`, {
        method: 'POST',
        body: JSON.stringify({
          ...newVariantForm,
          priceDeltaToman: Number(newVariantForm.priceDeltaToman),
          stockQuantity: Number(newVariantForm.stockQuantity),
          lowStockThreshold: Number(newVariantForm.lowStockThreshold),
        }),
      });
      notify('تنوع جدید به محصول اضافه شد.', 'success');
      setNewVariantForm({
        sku: `${editDraft.sku}-V${(editingProductObj?.variants.length || 1) + 2}`,
        titleFa: '',
        colorNameFa: 'طلایی',
        colorHex: '#B5945B',
        sizeLabelFa: 'تک‌سایز',
        priceDeltaToman: 0,
        stockQuantity: 5,
        lowStockThreshold: 3,
      });
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'افزودن تنوع انجام نشد.', 'error');
    }
  };

  const handleDeleteVariant = async (variantId: number, deleteProductIfLast: boolean) => {
    try {
      const res = await apiFetch<{ ok: boolean; deletedProduct?: boolean }>(
        `/api/admin/variants/${variantId}${deleteProductIfLast ? '?deleteProductIfLast=true' : ''}`,
        { method: 'DELETE' }
      );
      setConfirmDeleteVariant(null);
      if (res.deletedProduct && editDraft) {
        setEditDraft(null);
      }
      notify(
        res.deletedProduct
          ? 'تنها تنوع محصول و خود محصول از انبار و فروشگاه حذف شد.'
          : 'تنوع مورد نظر از انبار حذف شد.',
        'success'
      );
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'حذف از انبار انجام نشد.', 'error');
    }
  };

  const handleSaveStock = async (
    variantId: number,
    currentStock: number,
    currentThreshold: number
  ) => {
    const nextQty = stockDrafts[variantId] ?? currentStock;
    const nextThreshold = thresholdDrafts[variantId] ?? currentThreshold;
    try {
      await apiFetch(`/api/admin/inventory/${variantId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stockQuantity: Number(nextQty),
          lowStockThreshold: Number(nextThreshold),
        }),
      });
      notify('موجودی انبار به‌روزرسانی شد.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'به‌روزرسانی موجودی انجام نشد.', 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          ...newCat,
          parentId: newCat.parentId ? Number(newCat.parentId) : null,
          sortOrder: Number(newCat.sortOrder),
        }),
      });
      notify('دسته‌بندی جدید اضافه شد.', 'success');
      setNewCat({
        parentId: null,
        slug: '',
        nameFa: '',
        descriptionFa: '',
        imageUrl: '/src/assets/images/product_gold_jewelry_1796633058316.jpg',
        sortOrder: categories.length + 2,
      });
      await onRefresh();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'ایجاد دسته‌بندی انجام نشد.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`px-4 py-2 rounded-lg text-xs font-medium ${
              subTab === 'products'
                ? 'bg-[#121110] text-[#FAF8F5]'
                : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917]'
            }`}
          >
            محصولات و تخفیف‌ها ({toPersianDigits(products.length)})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('inventory')}
            className={`px-4 py-2 rounded-lg text-xs font-medium ${
              subTab === 'inventory'
                ? 'bg-[#121110] text-[#FAF8F5]'
                : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917]'
            }`}
          >
            موجودی انبار
          </button>
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 rounded-lg text-xs font-medium ${
              subTab === 'categories'
                ? 'bg-[#121110] text-[#FAF8F5]'
                : 'bg-[#FFFFFF] border border-[#E5DFD5] text-[#1C1917]'
            }`}
          >
            دسته‌بندی‌ها ({toPersianDigits(categories.length)})
          </button>
        </div>

        {subTab === 'products' && canWriteProducts && (
          <button
            type="button"
            onClick={() => setShowNewProd((v) => !v)}
            className="px-4 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-[#B5945B]" />
            <span>افزودن محصول جدید</span>
          </button>
        )}
      </div>

      {subTab === 'products' && (
        <div className="space-y-5">
          {showNewProd && canWriteProducts && (
            <form
              onSubmit={handleCreateProduct}
              className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <h3 className="sm:col-span-2 lg:col-span-3 text-sm font-semibold text-[#121110]">
                ایجاد محصول جدید
              </h3>
              <div>
                <label className="block text-xs mb-1">دسته‌بندی</label>
                <select
                  value={newProd.categoryId}
                  onChange={(e) => setNewProd({ ...newProd, categoryId: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFa}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">نام محصول (فارسی)</label>
                <input
                  type="text"
                  required
                  value={newProd.titleFa}
                  onChange={(e) => setNewProd({ ...newProd, titleFa: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">شناسه URL (انگلیسی)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={newProd.slug}
                  onChange={(e) => setNewProd({ ...newProd, slug: e.target.value.toLowerCase() })}
                  placeholder="gold-bracelet-nova"
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">کد کالا (SKU)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={newProd.sku}
                  onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                  placeholder="NR-JW-199"
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">قیمت پایه (تومان)</label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={newProd.basePriceToman}
                  onChange={(e) => setNewProd({ ...newProd, basePriceToman: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">موجودی اولیه</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={newProd.initialStock}
                  onChange={(e) => setNewProd({ ...newProd, initialStock: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">نوع تخفیف محصول</label>
                <select
                  value={newProd.discountType}
                  onChange={(e) =>
                    setNewProd({
                      ...newProd,
                      discountType: e.target.value as 'none' | 'percent' | 'fixed',
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                >
                  <option value="none">بدون تخفیف</option>
                  <option value="percent">درصدی (٪)</option>
                  <option value="fixed">مبلغ ثابت (تومان)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">مقدار تخفیف</label>
                <input
                  type="number"
                  min={0}
                  value={newProd.discountValue}
                  onChange={(e) => setNewProd({ ...newProd, discountValue: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">متریال</label>
                <input
                  type="text"
                  value={newProd.materialFa}
                  onChange={(e) => setNewProd({ ...newProd, materialFa: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs mb-1">تصویر محصول (بارگذاری یا مسیر)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={newProd.imageUrl}
                    onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })}
                    className="flex-1 px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-xs text-left"
                  />
                  <label className="px-3 py-2 bg-[#F2EFE9] border border-[#E5DFD5] rounded-lg text-xs cursor-pointer flex items-center gap-1.5 shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? '...' : 'آپلود تصویر'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleImageUpload(file, (url) => setNewProd((p) => ({ ...p, imageUrl: url })));
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs mb-1">توضیح کوتاه</label>
                <input
                  type="text"
                  value={newProd.subtitleFa}
                  onChange={(e) => setNewProd({ ...newProd, subtitleFa: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs mb-1">توضیحات کامل</label>
                <textarea
                  rows={2}
                  value={newProd.descriptionFa}
                  onChange={(e) => setNewProd({ ...newProd, descriptionFa: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={newProd.isFeatured}
                    onChange={(e) => setNewProd({ ...newProd, isFeatured: e.target.checked })}
                  />
                  <span>نمایش در برگزیده‌های صفحه اصلی</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewProd(false)}
                    className="px-4 py-2 border border-[#E5DFD5] rounded-lg text-xs"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
                  >
                    ذخیره محصول
                  </button>
                </div>
              </div>
            </form>
          )}

          {editDraft && editingProductObj && (
            <div className="bg-[#FFFFFF] border-2 border-[#121110] rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DFD5]">
                <div>
                  <p className="text-[11px] text-[#B5945B] font-medium">ویرایش جامع مشخصات، تصاویر، تخفیف و تنوع‌ها</p>
                  <h3 className="text-base font-semibold text-[#121110]">
                    ویرایش کامل: {editingProductObj.titleFa}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditDraft(null)}
                  className="p-2 rounded-lg border border-[#E5DFD5] text-[#78716C] hover:text-[#121110]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleUpdateProduct} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs mb-1">دسته‌بندی</label>
                    <select
                      value={editDraft.categoryId}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, categoryId: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nameFa}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs mb-1">نام محصول (فارسی)</label>
                    <input
                      type="text"
                      required
                      value={editDraft.titleFa}
                      onChange={(e) => setEditDraft({ ...editDraft, titleFa: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">زیرعنوان کوتاه</label>
                    <input
                      type="text"
                      value={editDraft.subtitleFa}
                      onChange={(e) => setEditDraft({ ...editDraft, subtitleFa: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">شناسه URL (Slug)</label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={editDraft.slug}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, slug: e.target.value.toLowerCase() })
                      }
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">کد محصول (SKU)</label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={editDraft.sku}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, sku: e.target.value.toUpperCase() })
                      }
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">جنس و متریال</label>
                    <input
                      type="text"
                      value={editDraft.materialFa}
                      onChange={(e) => setEditDraft({ ...editDraft, materialFa: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">قیمت پایه (تومان)</label>
                    <input
                      type="number"
                      required
                      min={1000}
                      value={editDraft.basePriceToman}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, basePriceToman: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">نوع تخفیف</label>
                    <select
                      value={editDraft.discountType}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          discountType: e.target.value as 'none' | 'percent' | 'fixed',
                        })
                      }
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                    >
                      <option value="none">بدون تخفیف</option>
                      <option value="percent">درصدی (٪)</option>
                      <option value="fixed">مبلغ ثابت (تومان)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs mb-1">مقدار تخفیف</label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0}
                        disabled={editDraft.discountType === 'none'}
                        value={editDraft.discountType === 'none' ? 0 : editDraft.discountValue}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, discountValue: Number(e.target.value) })
                        }
                        className="flex-1 px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm tabular-nums disabled:opacity-50"
                      />
                      {editDraft.discountType !== 'none' && (
                        <button
                          type="button"
                          onClick={() => handleClearProductDiscount(editDraft.id)}
                          className="px-3 py-2 bg-[#FFF5F5] border border-[#FECACA] text-[#991B1B] rounded-lg text-xs font-medium shrink-0"
                        >
                          حذف فوری تخفیف
                        </button>
                      )}
                    </div>
                  </div>
                  {editDraft.discountType !== 'none' && (
                    <>
                      <div>
                        <label className="block text-xs mb-1">شروع تخفیف (شمسی اختیاری)</label>
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="1405-09-16"
                          value={editDraft.jalaliDiscountStart}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, jalaliDiscountStart: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs mb-1">پایان تخفیف (شمسی اختیاری)</label>
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="1405-09-30"
                          value={editDraft.jalaliDiscountEnd}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, jalaliDiscountEnd: e.target.value })
                          }
                          className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left tabular-nums"
                        />
                      </div>
                    </>
                  )}
                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="block text-xs mb-1">توضیحات کامل محصول</label>
                    <textarea
                      rows={3}
                      value={editDraft.descriptionFa}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, descriptionFa: e.target.value })
                      }
                      className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                    />
                  </div>
                </div>

                {/* Product Gallery Editor */}
                <div className="bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#121110]">گالری تصاویر محصول</p>
                    <label className="px-3 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg text-xs cursor-pointer flex items-center gap-1.5">
                      <ImagePlus className="w-3.5 h-3.5 text-[#B5945B]" />
                      <span>{uploading ? 'در حال آپلود...' : 'افزودن تصویر جدید'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleImageUpload(file, (url) =>
                              setEditDraft((d) =>
                                d
                                  ? {
                                      ...d,
                                      images: [
                                        ...d.images,
                                        { url, altFa: d.titleFa, isPrimary: d.images.length === 0 },
                                      ],
                                    }
                                  : d
                              )
                            );
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {editDraft.images.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className="flex items-center gap-3 p-2.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-xl"
                      >
                        <img
                          src={img.url}
                          alt={img.altFa}
                          className="w-14 h-14 object-cover rounded-lg border border-[#E5DFD5] shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <input
                            type="text"
                            dir="ltr"
                            value={img.url}
                            onChange={(e) => {
                              const next = [...editDraft.images];
                              next[idx] = { ...next[idx], url: e.target.value };
                              setEditDraft({ ...editDraft, images: next });
                            }}
                            className="w-full px-2 py-1 bg-[#FAF8F5] border border-[#E5DFD5] rounded text-[11px] text-left"
                          />
                          <div className="flex items-center justify-between text-[11px]">
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input
                                type="radio"
                                name={`primary-img-${editDraft.id}`}
                                checked={img.isPrimary}
                                onChange={() => {
                                  const next = editDraft.images.map((item, i) => ({
                                    ...item,
                                    isPrimary: i === idx,
                                  }));
                                  setEditDraft({ ...editDraft, images: next });
                                }}
                              />
                              <span>تصویر اصلی</span>
                            </label>
                            {editDraft.images.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = editDraft.images.filter((_, i) => i !== idx);
                                  if (!next.some((x) => x.isPrimary) && next[0]) {
                                    next[0].isPrimary = true;
                                  }
                                  setEditDraft({ ...editDraft, images: next });
                                }}
                                className="text-[#991B1B] hover:underline"
                              >
                                حذف تصویر
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex flex-wrap items-center gap-5">
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={editDraft.isFeatured}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, isFeatured: e.target.checked })
                        }
                      />
                      <span>نمایش در برگزیده‌های صفحه اصلی</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={editDraft.isActive}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, isActive: e.target.checked })
                        }
                      />
                      <span>فعال و قابل خرید در سایت</span>
                    </label>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditDraft(null)}
                      className="px-4 py-2 border border-[#E5DFD5] rounded-lg text-xs"
                    >
                      بستن
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
                    >
                      ذخیره تغییرات محصول
                    </button>
                  </div>
                </div>
              </form>

              {/* Variants & Inventory Editor inside Full Product Edit */}
              <div className="pt-5 border-t border-[#E5DFD5] space-y-4">
                <h4 className="text-xs font-semibold text-[#121110]">
                  مدیریت تنوع‌ها (رنگ، سایز، SKU، اختلاف قیمت و موجودی انبار)
                </h4>

                <div className="space-y-3">
                  {editingProductObj.variants.map((v) => {
                    const vd = variantDrafts[v.id] || v;
                    const isLast = editingProductObj.variants.length <= 1;
                    return (
                      <div
                        key={v.id}
                        className="p-3.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-xl grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 items-end text-xs"
                      >
                        <div className="col-span-2 sm:col-span-2">
                          <label className="block text-[11px] text-[#78716C] mb-1">عنوان تنوع</label>
                          <input
                            type="text"
                            value={vd.titleFa}
                            onChange={(e) =>
                              setVariantDrafts({
                                ...variantDrafts,
                                [v.id]: { ...vd, titleFa: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#78716C] mb-1">SKU تنوع</label>
                          <input
                            type="text"
                            dir="ltr"
                            value={vd.sku}
                            onChange={(e) =>
                              setVariantDrafts({
                                ...variantDrafts,
                                [v.id]: { ...vd, sku: e.target.value.toUpperCase() },
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg text-left tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#78716C] mb-1">رنگ و کد</label>
                          <div className="flex gap-1.5">
                            <input
                              type="color"
                              value={vd.colorHex || '#B5945B'}
                              onChange={(e) =>
                                setVariantDrafts({
                                  ...variantDrafts,
                                  [v.id]: { ...vd, colorHex: e.target.value },
                                })
                              }
                              className="w-8 h-[30px] p-0.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded cursor-pointer"
                            />
                            <input
                              type="text"
                              value={vd.colorNameFa}
                              onChange={(e) =>
                                setVariantDrafts({
                                  ...variantDrafts,
                                  [v.id]: { ...vd, colorNameFa: e.target.value },
                                })
                              }
                              className="flex-1 min-w-0 px-2 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#78716C] mb-1">سایز</label>
                          <input
                            type="text"
                            value={vd.sizeLabelFa}
                            onChange={(e) =>
                              setVariantDrafts({
                                ...variantDrafts,
                                [v.id]: { ...vd, sizeLabelFa: e.target.value },
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#78716C] mb-1">اختلاف قیمت</label>
                          <input
                            type="number"
                            value={vd.priceDeltaToman}
                            onChange={(e) =>
                              setVariantDrafts({
                                ...variantDrafts,
                                [v.id]: { ...vd, priceDeltaToman: Number(e.target.value) },
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#78716C] mb-1">
                            موجودی (رزرو: {toPersianDigits(v.reservedQuantity)})
                          </label>
                          <input
                            type="number"
                            min={v.reservedQuantity}
                            value={vd.stockQuantity}
                            onChange={(e) =>
                              setVariantDrafts({
                                ...variantDrafts,
                                [v.id]: { ...vd, stockQuantity: Number(e.target.value) },
                              })
                            }
                            className="w-full px-2.5 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg tabular-nums"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => handleSaveVariant(vd)}
                            className="px-3 py-1.5 bg-[#121110] text-[#FAF8F5] rounded-lg font-medium"
                          >
                            ذخیره
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteVariant({ variantId: v.id, isLastVariant: isLast })
                            }
                            className="p-1.5 border border-[#FECACA] text-[#991B1B] rounded-lg hover:bg-[#FFF5F5]"
                            title="حذف تنوع"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add Variant Form */}
                <form
                  onSubmit={handleCreateVariant}
                  className="p-3.5 bg-[#FFFFFF] border border-dashed border-[#D6CFC4] rounded-xl grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 items-end text-xs"
                >
                  <div>
                    <label className="block text-[11px] text-[#78716C] mb-1">SKU تنوع جدید</label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={newVariantForm.sku}
                      onChange={(e) =>
                        setNewVariantForm({ ...newVariantForm, sku: e.target.value.toUpperCase() })
                      }
                      className="w-full px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-left"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#78716C] mb-1">عنوان تنوع جدید</label>
                    <input
                      type="text"
                      required
                      placeholder="مثلاً: نقره‌ای · سایز ۶"
                      value={newVariantForm.titleFa}
                      onChange={(e) =>
                        setNewVariantForm({ ...newVariantForm, titleFa: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#78716C] mb-1">رنگ</label>
                    <div className="flex gap-1.5">
                      <input
                        type="color"
                        value={newVariantForm.colorHex}
                        onChange={(e) =>
                          setNewVariantForm({ ...newVariantForm, colorHex: e.target.value })
                        }
                        className="w-8 h-[30px] p-0.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded"
                      />
                      <input
                        type="text"
                        value={newVariantForm.colorNameFa}
                        onChange={(e) =>
                          setNewVariantForm({ ...newVariantForm, colorNameFa: e.target.value })
                        }
                        className="flex-1 min-w-0 px-2 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#78716C] mb-1">سایز</label>
                    <input
                      type="text"
                      value={newVariantForm.sizeLabelFa}
                      onChange={(e) =>
                        setNewVariantForm({ ...newVariantForm, sizeLabelFa: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#78716C] mb-1">موجودی اولیه</label>
                    <input
                      type="number"
                      min={0}
                      value={newVariantForm.stockQuantity}
                      onChange={(e) =>
                        setNewVariantForm({
                          ...newVariantForm,
                          stockQuantity: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-[32px] px-3 bg-[#121110] text-[#FAF8F5] rounded-lg font-medium flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#B5945B]" />
                    <span>افزودن تنوع</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* Inline Delete Variant Confirmation */}
          {confirmDeleteVariant && (
            <div className="bg-[#FFF5F5] border border-[#FECACA] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[#991B1B] font-medium">
                {confirmDeleteVariant.isLastVariant
                  ? 'این تنها تنوع باقی‌مانده از این محصول است. با تایید حذف، کل محصول به همراه موجودی آن از فروشگاه حذف می‌شود.'
                  : 'آیا از حذف این تنوع از انبار و فروشگاه مطمئن هستید؟'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteVariant(null)}
                  className="px-3 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDeleteVariant(
                      confirmDeleteVariant.variantId,
                      confirmDeleteVariant.isLastVariant
                    )
                  }
                  className="px-4 py-1.5 bg-[#991B1B] text-[#FFFFFF] rounded-lg font-medium"
                >
                  تایید و حذف کامل
                </button>
              </div>
            </div>
          )}

          <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#F2EFE9] border-b border-[#E5DFD5] text-[#78716C]">
                <tr>
                  <th className="py-3 px-4 font-medium">محصول</th>
                  <th className="py-3 px-4 font-medium">کد SKU</th>
                  <th className="py-3 px-4 font-medium">قیمت پایه</th>
                  <th className="py-3 px-4 font-medium">تخفیف</th>
                  <th className="py-3 px-4 font-medium">وضعیت</th>
                  {canWriteProducts && <th className="py-3 px-4 font-medium">عملیات</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD5]">
                {products.map((p) => {
                  const hasDiscount = p.discountType !== 'none' && p.discountValue > 0;
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3 px-4 font-medium text-[#121110]">
                        <div className="flex items-center gap-2.5">
                          {p.images[0]?.url && (
                            <img
                              src={p.images[0].url}
                              alt={p.titleFa}
                              className="w-9 h-9 rounded-lg object-cover border border-[#E5DFD5] shrink-0"
                            />
                          )}
                          <span>{p.titleFa}</span>
                        </div>
                      </td>
                      <td dir="ltr" className="py-3 px-4 text-right tabular-nums text-[#78716C]">
                        {p.sku}
                      </td>
                      <td className="py-3 px-4 tabular-nums">{formatToman(p.basePriceToman)}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {!hasDiscount ? (
                          <span className="text-[#78716C]">ندارد</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-[#991B1B]">
                              {p.discountType === 'percent'
                                ? `${toPersianDigits(p.discountValue)}٪`
                                : formatToman(p.discountValue)}
                            </span>
                            {p.discountEndsAt && (
                              <span className="text-[11px] text-[#78716C]">
                                تا {formatJalaliDate(p.discountEndsAt)}
                              </span>
                            )}
                            {canWriteProducts && (
                              <button
                                type="button"
                                onClick={() => handleClearProductDiscount(p.id)}
                                className="px-2 py-0.5 bg-[#FFF5F5] border border-[#FECACA] text-[#991B1B] rounded text-[11px]"
                              >
                                حذف تخفیف
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">{p.isActive ? 'فعال' : 'غیرفعال'}</td>
                      {canWriteProducts && (
                        <td className="py-3 px-4">
                          {confirmDeleteProdId === p.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p.id)}
                                className="px-2.5 py-1 bg-[#991B1B] text-[#FFFFFF] rounded text-[11px]"
                              >
                                تایید حذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(null)}
                                className="px-2 py-1 border border-[#E5DFD5] rounded text-[11px]"
                              >
                                لغو
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => openFullEditor(p)}
                                className="text-[#121110] hover:text-[#B5945B] font-medium flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>ویرایش کامل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProdId(p.id)}
                                className="text-[#991B1B] hover:underline flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>حذف</span>
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'inventory' && (
        <div className="space-y-4">
          {confirmDeleteVariant && (
            <div className="bg-[#FFF5F5] border border-[#FECACA] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[#991B1B] font-medium">
                {confirmDeleteVariant.isLastVariant
                  ? 'این تنها تنوع محصول است؛ با حذف آن، کل محصول به همراه موجودی انبار حذف می‌شود. ادامه می‌دهید؟'
                  : 'آیا از حذف این ردیف تنوع از انبار مطمئن هستید؟'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteVariant(null)}
                  className="px-3 py-1.5 bg-[#FFFFFF] border border-[#E5DFD5] rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDeleteVariant(
                      confirmDeleteVariant.variantId,
                      confirmDeleteVariant.isLastVariant
                    )
                  }
                  className="px-4 py-1.5 bg-[#991B1B] text-[#FFFFFF] rounded-lg font-medium"
                >
                  تایید و حذف
                </button>
              </div>
            </div>
          )}

          <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#F2EFE9] border-b border-[#E5DFD5] text-[#78716C]">
                <tr>
                  <th className="py-3 px-4 font-medium">محصول و تنوع</th>
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium">کل موجودی</th>
                  <th className="py-3 px-4 font-medium">رزروشده</th>
                  <th className="py-3 px-4 font-medium">قابل فروش</th>
                  {(canWriteInventory || canWriteProducts) && (
                    <th className="py-3 px-4 font-medium">تنظیم موجودی و عملیات</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD5]">
                {products.flatMap((p) =>
                  p.variants.map((v) => {
                    const isLast = p.variants.length <= 1;
                    return (
                      <tr key={v.id} className="hover:bg-[#FAF8F5]">
                        <td className="py-3 px-4">
                          <span className="font-medium text-[#121110]">{p.titleFa}</span>
                          <span className="text-[#78716C] mr-2">· {v.titleFa}</span>
                        </td>
                        <td dir="ltr" className="py-3 px-4 text-right tabular-nums text-[#78716C]">
                          {v.sku}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{toPersianDigits(v.stockQuantity)}</td>
                        <td className="py-3 px-4 tabular-nums text-[#B5945B]">
                          {toPersianDigits(v.reservedQuantity)}
                        </td>
                        <td
                          className={`py-3 px-4 tabular-nums font-semibold ${
                            v.availableStock <= v.lowStockThreshold ? 'text-[#991B1B]' : 'text-[#121110]'
                          }`}
                        >
                          {toPersianDigits(v.availableStock)}
                        </td>
                        {(canWriteInventory || canWriteProducts) && (
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-2">
                              {canWriteInventory && (
                                <>
                                  <input
                                    type="number"
                                    min={v.reservedQuantity}
                                    value={stockDrafts[v.id] ?? v.stockQuantity}
                                    onChange={(e) =>
                                      setStockDrafts({
                                        ...stockDrafts,
                                        [v.id]: Number(e.target.value),
                                      })
                                    }
                                    title="موجودی کل"
                                    className="w-16 px-2 py-1 bg-[#FAF8F5] border border-[#E5DFD5] rounded text-xs tabular-nums"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    value={thresholdDrafts[v.id] ?? v.lowStockThreshold}
                                    onChange={(e) =>
                                      setThresholdDrafts({
                                        ...thresholdDrafts,
                                        [v.id]: Number(e.target.value),
                                      })
                                    }
                                    title="آستانه هشدار کمبود"
                                    className="w-14 px-2 py-1 bg-[#FAF8F5] border border-[#E5DFD5] rounded text-xs tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSaveStock(v.id, v.stockQuantity, v.lowStockThreshold)
                                    }
                                    className="px-3 py-1 bg-[#121110] text-[#FAF8F5] rounded text-xs"
                                  >
                                    ثبت
                                  </button>
                                </>
                              )}
                              {canWriteProducts && (
                                <button
                                  type="button"
                                  onClick={() => openFullEditor(p)}
                                  className="px-2.5 py-1 border border-[#E5DFD5] rounded text-xs hover:bg-[#F2EFE9]"
                                >
                                  ویرایش کامل
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteVariant({
                                    variantId: v.id,
                                    isLastVariant: isLast,
                                  })
                                }
                                className="px-2.5 py-1 border border-[#FECACA] text-[#991B1B] rounded text-xs hover:bg-[#FFF5F5]"
                              >
                                حذف
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'categories' && (
        <div className="space-y-5">
          {canWriteCategories && (
            <form
              onSubmit={handleCreateCategory}
              className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs mb-1">دسته والد (اختیاری)</label>
                <select
                  value={newCat.parentId ?? ''}
                  onChange={(e) =>
                    setNewCat({
                      ...newCat,
                      parentId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                >
                  <option value="">دسته اصلی</option>
                  {categories
                    .filter((c) => !c.parentId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameFa}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs mb-1">نام دسته‌بندی</label>
                <input
                  type="text"
                  required
                  value={newCat.nameFa}
                  onChange={(e) => setNewCat({ ...newCat, nameFa: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">نامک (Slug انگلیسی)</label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={newCat.slug}
                  onChange={(e) => setNewCat({ ...newCat, slug: e.target.value.toLowerCase() })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm text-left"
                />
              </div>
              <div>
                <label className="block text-xs mb-1">توضیح کوتاه</label>
                <input
                  type="text"
                  value={newCat.descriptionFa}
                  onChange={(e) => setNewCat({ ...newCat, descriptionFa: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-[#E5DFD5] rounded-lg text-sm"
                />
              </div>
              <button
                type="submit"
                className="h-[38px] px-4 bg-[#121110] text-[#FAF8F5] rounded-lg text-xs font-medium"
              >
                افزودن دسته
              </button>
            </form>
          )}

          <div className="bg-[#FFFFFF] border border-[#E5DFD5] rounded-2xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#F2EFE9] border-b border-[#E5DFD5] text-[#78716C]">
                <tr>
                  <th className="py-3 px-4 font-medium">نام دسته</th>
                  <th className="py-3 px-4 font-medium">دسته والد</th>
                  <th className="py-3 px-4 font-medium">Slug</th>
                  <th className="py-3 px-4 font-medium">توضیحات</th>
                  <th className="py-3 px-4 font-medium">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD5]">
                {categories.map((c) => {
                  const parent = c.parentId ? categories.find((p) => p.id === c.parentId) : null;
                  return (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-medium text-[#121110]">
                        {parent ? `↳ ${c.nameFa}` : c.nameFa}
                      </td>
                      <td className="py-3 px-4 text-[#78716C]">
                        {parent ? parent.nameFa : 'اصلی'}
                      </td>
                      <td dir="ltr" className="py-3 px-4 text-right text-[#78716C]">
                        {c.slug}
                      </td>
                      <td className="py-3 px-4 text-[#78716C]">{c.descriptionFa}</td>
                      <td className="py-3 px-4">{c.isActive ? 'فعال' : 'غیرفعال'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
