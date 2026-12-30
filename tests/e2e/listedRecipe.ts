import type { Page } from '@playwright/test';

/**
 * Finds a recipe in the main list. It can also be the newest recipe, or be on
 * several shelves, so its title alone could match more than one button.
 */
export function listedRecipe(page: Page, name: string) {
  return page
    .getByRole('list', { name: 'Recipes', exact: true })
    .getByRole('button', { name });
}
