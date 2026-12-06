import dotenv from 'dotenv';
import { runReleaseSync } from '../server/services/release-sync.js';

dotenv.config({ path: '.env.local' });
dotenv.config();

const includeSeed = process.argv.includes('--seed');

runReleaseSync({ mode: 'auto', includeSnapshotSeed: includeSeed })
  .then((res) => {
    console.log('\n=== FragranceLab Automated Release Sync Complete ===');
    console.log(`Checked sources:   ${res.checkedSources.join(', ')}`);
    console.log(`Imported new:      ${res.imported}`);
    console.log(`Enriched existing: ${res.enriched}`);
    console.log(`Images added:      ${res.imagesAdded}`);
    console.log(`Total fragrances:  ${res.totalFragrances}`);
    console.log(`Total brands:      ${res.totalBrands}`);
    if (res.addedSamples.length > 0) {
      console.log('Sample new additions:');
      for (const s of res.addedSamples) {
        console.log(`  - ${s.name} (${s.brandName}, ${s.releaseYear ?? 'n/a'})`);
      }
    }
    console.log('====================================================\n');
  })
  .catch((err) => {
    console.error('Release sync failed:', err);
    process.exit(1);
  });
