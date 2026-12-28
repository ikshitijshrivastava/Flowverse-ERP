import type { SuiteProductId } from '../types/domain';

export type ProductBuildMode = 'suite' | 'distributionflow' | 'retailflow';

const RAW_MODE: ProductBuildMode =
  typeof __PRODUCT_BUILD_MODE__ !== 'undefined' ? __PRODUCT_BUILD_MODE__ : 'suite';

export const PRODUCT_BUILD_MODE: ProductBuildMode =
  RAW_MODE === 'retailflow' || RAW_MODE === 'distributionflow' ? RAW_MODE : 'suite';

export const IS_RETAILFLOW_INCLUDED: boolean = PRODUCT_BUILD_MODE !== 'distributionflow';
export const IS_DISTRIBUTIONFLOW_INCLUDED: boolean = PRODUCT_BUILD_MODE !== 'retailflow';
export const IS_RETAILFLOW_ONLY_BUILD: boolean = PRODUCT_BUILD_MODE === 'retailflow';
export const IS_DISTRIBUTIONFLOW_ONLY_BUILD: boolean = PRODUCT_BUILD_MODE === 'distributionflow';

export function isProductIncludedInBuild(product: SuiteProductId): boolean {
  if (product === 'RETAILFLOW') return IS_RETAILFLOW_INCLUDED;
  return IS_DISTRIBUTIONFLOW_INCLUDED;
}

export function getBuildModeBudgetKb(mode: ProductBuildMode = PRODUCT_BUILD_MODE): number {
  return mode === 'retailflow' ? 200 : 250;
}
