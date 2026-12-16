// The manifest's permission lists. The product must not require a permission that adds an install warning the old
// Nanobrowser did not have, or Chrome turns it off on update until the user accepts; the autorun build requires them,
// so its checks run without a click.
import { describe, expect, it } from 'vitest';
import { OPTIONAL_PERMISSIONS, permissionLists } from '../manifest-permissions';

// Tab groups are no longer used: the agent controls every http(s) tab, with no grouping.
const THREE = ['notifications', 'downloads', 'downloads.open'];

describe('manifest permission lists', () => {
  it('the product makes the three optional and requires none of them', () => {
    const product = permissionLists('product');
    expect([...OPTIONAL_PERMISSIONS].sort()).toEqual([...THREE].sort());
    for (const p of THREE) expect(product.permissions).not.toContain(p);
    expect([...product.optional_permissions].sort()).toEqual([...THREE].sort());
  });

  it('the product requires scripting, for the page border, and does not ask for activeTab', () => {
    const product = permissionLists('product');
    expect(product.permissions).toContain('scripting');
    expect(product.permissions).not.toContain('activeTab');
    expect(product.optional_permissions).not.toContain('activeTab');
  });

  it('the autorun build requires the three and has nothing optional', () => {
    const autorun = permissionLists('autorun');
    for (const p of THREE) expect(autorun.permissions).toContain(p);
    expect(autorun.optional_permissions).toEqual([]);
  });

  it('both builds require the same other permissions', () => {
    const others = (list: string[]) => list.filter(p => !THREE.includes(p)).sort();
    expect(others(permissionLists('product').permissions)).toEqual(others(permissionLists('autorun').permissions));
  });
});
