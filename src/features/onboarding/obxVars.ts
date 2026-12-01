// src/features/onboarding/obxVars.ts
// @eligi:onb-vars — cores do onboarding como variaveis CSS, todas vindas de
// brand.tokens.json. O onboarding-v2.css so le estas variaveis: nenhum hex
// solto no CSS.
import type { CSSProperties } from 'react'
import { brand } from '@/shared/brand.generated'
import { typography } from '@/shared/theme'

export const OBX_VARS = {
  '--obx-page': brand.surfaceWarm.page,
  '--obx-soft': brand.surfaceWarm.soft,
  '--obx-tint': brand.surfaceWarm.tint,
  '--obx-border': brand.surfaceWarm.border,
  '--obx-border-strong': brand.surfaceWarm.borderStrong,
  '--obx-card': brand.core.white,
  '--obx-ink': brand.core.graphite,
  '--obx-ink2': brand.surfaceLight.ink2,
  '--obx-on-border': brand.stateOn.border,
  '--obx-on-from': brand.stateOn.bgFrom,
  '--obx-on-to': brand.stateOn.bgTo,
  '--obx-on-ink': brand.stateOn.ink,
  '--obx-on-shadow': brand.stateOn.shadow,
  '--obx-track-from': brand.stateOn.trackFrom,
  '--obx-track-to': brand.stateOn.trackTo,
  '--obx-warn': brand.functionalLegacy.amberInk,
  '--obx-error': brand.functional.error,
  '--obx-focus': brand.focus.outline,
  '--obx-font': typography.fontFamily,
  '--obx-font-display': typography.fontFamilyDisplay,
  '--obx-font-mono': typography.fontFamilyMono,
} as CSSProperties
