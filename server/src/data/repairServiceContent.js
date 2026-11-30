/**
 * RepairMyPair + MaintainMyPair + WashMyPair service tiles (name, description, price) —
 * single source of truth for API defaults and the `npm run update-repair-content`
 * DB script.
 */
const REPAIR_SERVICE_CONTENT = [
  {
    code: 'sole_bottom_construction',
    name: 'Sole & Bottom Construction Repairs',
    description:
      'Complete bottom-up sole restoration, from re-gluing delaminated outsoles and replacing worn heels to full resoles and midsole rebuilds.',
    priceRupees: 236,
    sortOrder: 1,
  },
  {
    code: 'upper_seam_restoration',
    name: 'Upper Material & Seam Restoration',
    description:
      'Full upper and interior restoration to patch tears, fix split seams, rebuild heel linings, and replace damaged panels.',
    priceRupees: 236,
    sortOrder: 2,
  },
  {
    code: 'hardware_fastener',
    name: 'Hardware & Fastener Repairs',
    description:
      'Complete hardware and fastener replacement for eyelets, zippers, buckles, velcro, and snaps.',
    priceRupees: 236,
    sortOrder: 3,
  },
  {
    code: 'fit_structural',
    name: 'Fit & Structural Adjustments',
    description:
      'Fixes squeaks, shaky support inside your shoes, and stretches tight spots for a comfortable fit.',
    priceRupees: 236,
    sortOrder: 4,
  },
];

/** MaintainMyPair service tiles. */
const MAINTENANCE_SERVICE_CONTENT = [
  {
    code: 'protection_conditioning',
    name: 'Protection & Conditioning',
    description:
      'Protect and revive your footwear with hydrophobic weatherproofing, UV shielding, and deep-leather conditioning to keep your shoes soft, vibrant, and dirt-resistant.',
    priceRupees: 236,
    sortOrder: 1,
  },
  {
    code: 'surface_care_polishing',
    name: 'Preventive Surface Care & Polishing',
    description:
      "Restore your footwear's original shine with material-specific brushing, premium polishing, and precise edge detailing to eliminate buildup and yellowing.",
    priceRupees: 236,
    sortOrder: 2,
  },
  {
    code: 'structural_shape',
    name: 'Structural & Shape Maintenance',
    description:
      'Refresh your shoes inside and out with professional steam reshaping, antimicrobial lining sanitization, and factory-fresh lace care.',
    priceRupees: 236,
    sortOrder: 3,
  },
  {
    code: 'storage_preservation',
    name: 'Storage & Preservation Prep',
    description:
      'Safeguard your footwear from long-term wear with custom sole protection and humidity-controlled seasonal storage prep.',
    priceRupees: 236,
    sortOrder: 4,
  },
];

/** WashMyPair service tiles. */
const WASH_SERVICE_CONTENT = [
  {
    code: 'exterior_surface_deep_clean',
    name: 'Exterior & Surface Deep Cleaning',
    description:
      'Comprehensive deep cleaning that lifts dirt from uppers, scrubs soles clean, and restores yellowed midsoles across all materials.',
    priceRupees: 236,
    sortOrder: 1,
  },
  {
    code: 'interior_care_sanitization',
    name: 'Interior Care & Sanitization',
    description:
      'Deep interior extraction wash and antibacterial treatment to eliminate trapped sweat, dirt, and odor-causing bacteria.',
    priceRupees: 236,
    sortOrder: 2,
  },
  {
    code: 'detailing_finishing',
    name: 'Detailing & Finishing',
    description:
      'Targeted stain treatment, deep lace soaking, and controlled moisture extraction for a spot-free, safe finish.',
    priceRupees: 236,
    sortOrder: 3,
  },
];

module.exports = {
  REPAIR_SERVICE_CONTENT,
  MAINTENANCE_SERVICE_CONTENT,
  WASH_SERVICE_CONTENT,
};
