import { Autocomplete, Stack, TextField } from '@mui/material';
import { listTags, type Filter } from './api.ts';
import { useLoad } from './useLoad.ts';

type Props = { filter: Filter; onChange: (filter: Filter) => void };

/** Narrows the recipe list by text and by tag. */
export function RecipeFilter({ filter, onChange }: Props) {
  const { data: tags, error } = useLoad(listTags);

  return (
    <Stack
      role="search"
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ mb: 2 }}
    >
      <TextField
        type="search"
        label="Search recipes"
        value={filter.search}
        onChange={(event) =>
          onChange({ ...filter, search: event.target.value })
        }
        fullWidth
      />
      <Autocomplete
        multiple
        fullWidth
        filterSelectedOptions
        // Chosen tags stay valid even if no recipe uses them any more
        options={[...new Set([...filter.tags, ...(tags ?? [])])]}
        loading={!tags && !error}
        noOptionsText={error ? 'The tags couldn’t be loaded' : 'No tags found'}
        value={filter.tags}
        onChange={(_event, value) => onChange({ ...filter, tags: value })}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Filter by tag"
            helperText={
              filter.tags.length > 2 &&
              'Shows recipes with at least two of these, best matches first'
            }
          />
        )}
      />
    </Stack>
  );
}
