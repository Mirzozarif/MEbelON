import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useApp } from '@/context/AppContext';
import { RepoError } from '@/data/repository';
import { calculateAccessoriesCost, calculateEstimate } from '@/features/calculator/engine';
import type {
  AccessoryOption,
  AuthUser,
  Category,
  CalculatorInput,
  FurnitureType,
  HardwareTierId,
  Order,
  ProductColor,
  UploadedImage,
} from '@/types';
import { pickImageFromLibrary } from '@/utils/pickImage';
import { localize } from '@/utils/text';

const DRAFT_KEY = '@mebelon/builder-draft/v1';

function dimensionsFor(type: FurnitureType): { width: string; height: string; depth: string; shelves: number; doors: number; drawers: number } {
  switch (type) {
    case 'kitchen':
      return { width: '240', height: '220', depth: '60', shelves: 2, doors: 4, drawers: 0 };
    case 'wardrobe':
      return { width: '200', height: '240', depth: '60', shelves: 4, doors: 3, drawers: 0 };
    case 'desk':
      return { width: '140', height: '75', depth: '65', shelves: 0, doors: 0, drawers: 2 };
    case 'shelving':
      return { width: '100', height: '200', depth: '35', shelves: 5, doors: 0, drawers: 0 };
    case 'cabinet':
    default:
      return { width: '160', height: '200', depth: '45', shelves: 2, doors: 2, drawers: 0 };
  }
}

export interface BuilderParams {
  categorySlug?: string;
  productId?: string;
  width?: string;
  height?: string;
  depth?: string;
}

interface Draft {
  categoryId: string;
  widthCm: string;
  heightCm: string;
  depthCm: string;
  materialId: string;
  colorHex: string;
  colorText: string;
  hardwareTierId: string;
  shelves: number;
  doors: number;
  drawers: number;
  accessories: string[];
  requirements: string;
  comment: string;
}

function parseDimension(value: string, fallback: number): number {
  const normalized = value.replace(',', '.').trim();
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 10) : fallback;
}

function collectColors(categoryId: string, products: ReturnType<typeof useApp>['data']['products']): ProductColor[] {
  const seen = new Set<string>();
  const result: ProductColor[] = [];
  for (const product of products) {
    if (!product.isActive || product.categoryId !== categoryId) continue;
    for (const color of product.colors) {
      const key = color.hex.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(color);
    }
  }
  return result;
}

export function useBuilder(params: BuilderParams) {
  const { data, repo, language, refresh, notify, t } = useApp();
  const activeCategories = useMemo(() => data.categories.filter((item) => item.isActive), [data.categories]);
  const boardMaterials = useMemo(() => data.materials.filter((item) => item.isActive && item.kind === 'board'), [data.materials]);
  const edgeMaterial = useMemo(() => data.materials.find((item) => item.isActive && item.kind === 'edge'), [data.materials]);
  const tiers = data.calculatorConfig.hardwareTiers;
  const accessories = data.calculatorConfig.accessories;

  const linkedProduct = useMemo(() => (params.productId ? data.products.find((item) => item.id === params.productId) : undefined), [data.products, params.productId]);
  const initialCategory = useMemo(() => {
    if (linkedProduct) return activeCategories.find((item) => item.id === linkedProduct.categoryId);
    const byParam = activeCategories.find((item) => item.slug === params.categorySlug || item.id === params.categorySlug);
    return byParam ?? activeCategories[0];
  }, [activeCategories, linkedProduct, params.categorySlug]);

  const defaults = dimensionsFor(initialCategory?.calculatorType ?? 'wardrobe');
  const initialMaterialId = linkedProduct?.materialIds.find((id) => boardMaterials.some((item) => item.id === id)) ?? boardMaterials[0]?.id ?? '';
  const initialHardware = tiers.find((tier) => tier.id === 'standard')?.id ?? tiers[0]?.id ?? 'standard';
  const hasPrefillParams = Boolean(params.productId || params.categorySlug || params.width || params.height || params.depth);

  const [categoryId, setCategoryId] = useState(initialCategory?.id ?? '');
  const [widthCm, setWidthCm] = useState(linkedProduct ? String(linkedProduct.widthCm) : params.width ?? defaults.width);
  const [heightCm, setHeightCm] = useState(linkedProduct ? String(linkedProduct.heightCm) : params.height ?? defaults.height);
  const [depthCm, setDepthCm] = useState(linkedProduct ? String(linkedProduct.depthCm) : params.depth ?? defaults.depth);
  const [materialIdState, setMaterialId] = useState(initialMaterialId);
  const [colorHexState, setColorHex] = useState(linkedProduct?.colors[0]?.hex ?? '');
  const [colorText, setColorText] = useState('');
  const [hardwareTierState, setHardwareTierId] = useState<string>(initialHardware);
  const [shelves, setShelves] = useState(linkedProduct ? defaults.shelves : defaults.shelves);
  const [doors, setDoors] = useState(linkedProduct ? defaults.doors : defaults.doors);
  const [drawers, setDrawers] = useState(linkedProduct ? defaults.drawers : defaults.drawers);
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([]);
  const [requirements, setRequirements] = useState('');
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<UploadedImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const hydrated = useRef(false);

  const category: Category | undefined = activeCategories.find((item) => item.id === categoryId) ?? initialCategory;
  const colors = useMemo(() => collectColors(category?.id ?? '', data.products), [category?.id, data.products]);
  // Derive a valid selection even if catalog data changes (for example after an admin edit).
  const materialId = boardMaterials.some((item) => item.id === materialIdState) ? materialIdState : boardMaterials[0]?.id ?? '';
  const hardwareTierId = tiers.some((item) => item.id === hardwareTierState) ? hardwareTierState : tiers[0]?.id ?? 'standard';
  const colorHex = colors.some((color) => color.hex === colorHexState) ? colorHexState : colors[0]?.hex ?? '';

  // Restore an unfinished draft only when the user did not arrive with explicit builder parameters.
  useEffect(() => {
    let active = true;
    (async () => {
      if (hasPrefillParams) {
        hydrated.current = true;
        return;
      }
      try {
        const raw = await AsyncStorage.getItem(DRAFT_KEY);
        if (raw && active) {
          const draft = JSON.parse(raw) as Partial<Draft>;
          if (draft.categoryId && activeCategories.some((item) => item.id === draft.categoryId)) setCategoryId(draft.categoryId);
          if (typeof draft.widthCm === 'string') setWidthCm(draft.widthCm);
          if (typeof draft.heightCm === 'string') setHeightCm(draft.heightCm);
          if (typeof draft.depthCm === 'string') setDepthCm(draft.depthCm);
          if (draft.materialId && boardMaterials.some((item) => item.id === draft.materialId)) setMaterialId(draft.materialId);
          if (typeof draft.colorHex === 'string') setColorHex(draft.colorHex);
          if (typeof draft.colorText === 'string') setColorText(draft.colorText);
          if (draft.hardwareTierId && tiers.some((item) => item.id === draft.hardwareTierId)) setHardwareTierId(draft.hardwareTierId);
          if (typeof draft.shelves === 'number') setShelves(draft.shelves);
          if (typeof draft.doors === 'number') setDoors(draft.doors);
          if (typeof draft.drawers === 'number') setDrawers(draft.drawers);
          if (Array.isArray(draft.accessories)) setSelectedAccessories(draft.accessories.filter((id) => accessories.some((item) => item.id === id)));
          if (typeof draft.requirements === 'string') setRequirements(draft.requirements);
          if (typeof draft.comment === 'string') setComment(draft.comment);
          notify(t('builder.draftSaved'), 'info');
        }
      } catch {
        // ignore unreadable draft
      } finally {
        if (active) hydrated.current = true;
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const draft: Draft = useMemo(
    () => ({
      categoryId,
      widthCm,
      heightCm,
      depthCm,
      materialId,
      colorHex,
      colorText,
      hardwareTierId,
      shelves,
      doors,
      drawers,
      accessories: selectedAccessories,
      requirements,
      comment,
    }),
    [categoryId, widthCm, heightCm, depthCm, materialId, colorHex, colorText, hardwareTierId, shelves, doors, drawers, selectedAccessories, requirements, comment],
  );

  useEffect(() => {
    if (!hydrated.current) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft)).catch(() => undefined);
    }, 450);
    return () => clearTimeout(timer);
  }, [draft]);

  const selectedColor = colors.find((color) => color.hex === colorHex);
  const selectedMaterial = boardMaterials.find((item) => item.id === materialId);
  const selectedTier = tiers.find((item) => item.id === hardwareTierId);

  const input: CalculatorInput = useMemo(
    () => ({
      furnitureType: category?.calculatorType ?? 'wardrobe',
      widthMm: parseDimension(widthCm, 0),
      heightMm: parseDimension(heightCm, 0),
      depthMm: parseDimension(depthCm, 0),
      boardThicknessMm: selectedMaterial?.thicknessMm ?? 16,
      shelves,
      doors,
      drawers,
      materialId,
      edgeMaterialId: edgeMaterial?.id ?? '',
      hardwareTierId: (selectedTier?.id ?? 'standard') as HardwareTierId,
      edgeBanding: Boolean(edgeMaterial),
    }),
    [category?.calculatorType, widthCm, heightCm, depthCm, selectedMaterial?.thicknessMm, shelves, doors, drawers, materialId, edgeMaterial, selectedTier?.id],
  );

  const estimate = useMemo(() => calculateEstimate(input, data.calculatorConfig, data.materials), [input, data.calculatorConfig, data.materials]);
  const accessoriesCost = useMemo(
    () => (estimate.ok ? calculateAccessoriesCost(selectedAccessories, accessories, input) : 0),
    [estimate.ok, selectedAccessories, accessories, input],
  );
  const estimatedPrice = estimate.ok ? Math.round((estimate.sellingPrice + accessoriesCost) * 100) / 100 : null;

  const selectCategory = (nextId: string) => {
    const next = activeCategories.find((item) => item.id === nextId);
    if (!next || next.id === categoryId) return;
    setCategoryId(next.id);
    const nextDefaults = dimensionsFor(next.calculatorType);
    setWidthCm(nextDefaults.width);
    setHeightCm(nextDefaults.height);
    setDepthCm(nextDefaults.depth);
    setShelves(nextDefaults.shelves);
    setDoors(nextDefaults.doors);
    setDrawers(nextDefaults.drawers);
  };

  const toggleAccessory = (id: string) => {
    setSelectedAccessories((previous) => (previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]));
  };

  const pickPhoto = async () => {
    if (photos.length >= 3 || uploading || !repo) return;
    try {
      const file = await pickImageFromLibrary(0.4);
      if (!file) return;
      setUploading(true);
      const uploaded = await repo.uploadImage('order-attachments', file);
      setPhotos((previous) => [...previous, uploaded].slice(0, 3));
    } catch {
      notify(t('common.photoError'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (index: number) => setPhotos((previous) => previous.filter((_, i) => i !== index));

  const submit = async (user: AuthUser): Promise<Order> => {
    if (!repo) throw new RepoError('not_configured');
    if (!category) throw new RepoError('category_missing');
    if (parseDimension(widthCm, 0) === 0 || parseDimension(heightCm, 0) === 0 || parseDimension(depthCm, 0) === 0) {
      throw new RepoError('invalid_dimensions');
    }
    setSubmitting(true);
    try {
      const categoryName = localize(category.name, language);
      const linkedName = linkedProduct ? localize(linkedProduct.name, language) : '';
      const colorName = selectedColor ? localize(selectedColor.name, language) : colorText.trim();
      const description = `${linkedName || categoryName}, ${widthCm} × ${heightCm} × ${depthCm} см${colorName ? `, ${colorName}` : ''}`;
      const order = await repo.createOrder({
        customerName: user.fullName,
        customerPhone: user.phone,
        customerAddress: user.address,
        description,
        categoryId: category.id,
        productId: linkedProduct?.id ?? null,
        measurements: {
          widthCm: Number(widthCm.replace(',', '.')),
          heightCm: Number(heightCm.replace(',', '.')),
          depthCm: Number(depthCm.replace(',', '.')),
        },
        specs: {
          materialId,
          materialName: selectedMaterial ? localize(selectedMaterial.name, language) : undefined,
          color: colorName || undefined,
          hardwareTierId: selectedTier?.id,
          accessories: selectedAccessories,
          requirements: requirements.trim() || undefined,
          comment: comment.trim() || undefined,
          calculatorResult: estimate.ok ? estimate : undefined,
          productName: linkedName || undefined,
        },
        estimatedPrice,
        source: 'builder',
        comments: comment.trim(),
        attachments: photos.map((photo) => photo.path),
      });
      await AsyncStorage.removeItem(DRAFT_KEY).catch(() => undefined);
      await refresh();
      return order;
    } finally {
      setSubmitting(false);
    }
  };

  const accessoryLabel = (accessory: AccessoryOption) => {
    const unit = t(`builder.accessory${accessory.unit === 'fixed' ? 'Fixed' : accessory.unit === 'per_door' ? 'PerDoor' : accessory.unit === 'per_drawer' ? 'PerDrawer' : 'PerM2'}` as 'builder.accessoryFixed');
    return unit;
  };

  return {
    // data
    activeCategories,
    boardMaterials,
    tiers,
    accessories,
    category,
    colors,
    estimatedPrice,
    estimate,
    estimatedPriceAvailable: estimate.ok,
    linkedProduct,
    // state
    categoryId,
    widthCm,
    heightCm,
    depthCm,
    materialId,
    colorHex,
    colorText,
    hardwareTierId,
    shelves,
    doors,
    drawers,
    selectedAccessories,
    requirements,
    comment,
    photos,
    uploading,
    submitting,
    // setters
    selectCategory,
    setWidthCm,
    setHeightCm,
    setDepthCm,
    setMaterialId,
    setColorHex,
    setColorText,
    setHardwareTierId,
    setShelves,
    setDoors,
    setDrawers,
    toggleAccessory,
    setRequirements,
    setComment,
    pickPhoto,
    removePhoto,
    submit,
    accessoryLabel,
    // helpers
    descriptions: {
      category: (value: Category) => localize(value.name, language),
      option: (value: AccessoryOption) => localize(value.name, language),
    },
  };
}

