import {
  Autocomplete,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useRef, useState } from 'react';
import { listTags, type Filter } from './api.ts';
import { mostUsedTags } from './mostUsedTags.ts';
import { useLoad } from './useLoad.ts';

/** How many of the most-used tags always have a button. */
const TAG_BUTTONS = 7;

type Props = { filter: Filter; onChange: (filter: Filter) => void };

/** Narrows the recipe list by text and by tag. */
export function RecipeFilter({ filter, onChange }: Props) {
  // If this fails, the chosen tags still have buttons and the picker says so
  const { data: tags, error } = useLoad(listTags);
  const [picking, setPicking] = useState(false);
  const allTagsButton = useRef<HTMLButtonElement>(null);

  const mostUsed = mostUsedTags(tags ?? [], TAG_BUTTONS).map(
    ({ name }) => name,
  );
  const others = filter.tags.filter((tag) => !mostUsed.includes(tag));

  function setTags(tags: string[]) {
    onChange({ ...filter, tags });
  }

  function toggle(tag: string) {
    if (!filter.tags.includes(tag)) {
      setTags([...filter.tags, tag]);
      return;
    }
    setTags(filter.tags.filter((chosen) => chosen !== tag));
    // Its button is about to go, so the focus needs somewhere else to be
    if (others.includes(tag)) allTagsButton.current?.focus();
  }

  return (
    // useFlexGap, because spacing would otherwise replace the row's margins
    <Stack role="search" useFlexGap spacing={2} sx={{ mb: 3 }}>
      <TextField
        type="search"
        label="Search recipes"
        value={filter.search}
        onChange={(event) =>
          onChange({ ...filter, search: event.target.value })
        }
        fullWidth
      />
      <Box
        role="group"
        aria-label="Filter by tag"
        sx={{
          display: 'flex',
          gap: 1,
          // On a phone the row scrolls, and reaches both edges of the screen
          flexWrap: { xs: 'nowrap', sm: 'wrap' },
          overflowX: { xs: 'auto', sm: 'visible' },
          mx: { xs: -2, sm: 0 },
          px: { xs: 2, sm: 0 },
          // Room for the focus ring, which scrolling would otherwise cut off
          py: { xs: 0.5, sm: 0 },
        }}
      >
        <FilterButton
          label="All"
          chosen={filter.tags.length === 0}
          onClick={() => setTags([])}
        />
        {[...mostUsed, ...others].map((tag) => (
          <FilterButton
            key={tag}
            label={tag}
            count={tags?.find(({ name }) => name === tag)?.count}
            chosen={filter.tags.includes(tag)}
            onClick={() => toggle(tag)}
          />
        ))}
        <Button
          ref={allTagsButton}
          variant="outlined"
          aria-expanded={picking}
          onClick={() => setPicking(!picking)}
          sx={{ flexShrink: 0 }}
        >
          All tags
        </Button>
      </Box>
      {picking && (
        <Autocomplete
          multiple
          fullWidth
          openOnFocus
          filterSelectedOptions
          // Chosen tags stay valid even if no recipe uses them any more
          options={[
            ...new Set([
              ...filter.tags,
              ...(tags ?? []).map(({ name }) => name),
            ]),
          ]}
          loading={!tags && !error}
          noOptionsText={
            error ? 'The tags couldn’t be loaded' : 'No tags found'
          }
          value={filter.tags}
          onChange={(_event, value) => setTags(value)}
          renderInput={(params) => (
            <TextField {...params} label="Find a tag" autoFocus />
          )}
        />
      )}
      {filter.tags.length > 2 && (
        <Typography variant="body2" color="textSecondary">
          Shows recipes with at least two of these tags, best matches first
        </Typography>
      )}
    </Stack>
  );
}

type FilterButtonProps = {
  label: string;
  count?: number;
  chosen: boolean;
  onClick: () => void;
};

function FilterButton({ label, count, chosen, onClick }: FilterButtonProps) {
  return (
    <Button
      variant="contained"
      aria-pressed={chosen}
      onClick={onClick}
      sx={[
        { flexShrink: 0 },
        !chosen && {
          bgcolor: 'tag.main',
          color: 'tag.contrastText',
          '&:hover': {
            bgcolor: 'tag.main',
            boxShadow: 'inset 0 0 0 1px currentColor',
          },
        },
      ]}
    >
      <Box
        component="span"
        sx={{
          // Shortens a very long tag, but not for screen readers
          maxWidth: '14rem',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Box>
      {count !== undefined && <span>&nbsp;{count}</span>}
    </Button>
  );
}
