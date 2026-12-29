import { Chip, Stack } from '@mui/material';

type Props = {
  tags: string[];
  /** Leaves out the list markup, which isn't allowed inside a button. */
  insideButton?: boolean;
};

export function Tags({ tags, insideButton = false }: Props) {
  if (tags.length === 0) return null;

  return (
    <Stack
      component={insideButton ? 'span' : 'ul'}
      aria-label={insideButton ? undefined : 'Tags'}
      direction="row"
      sx={{ flexWrap: 'wrap', gap: 1, my: 0, p: 0 }}
    >
      {tags.map((tag) => (
        <Chip
          key={tag}
          component={insideButton ? 'span' : 'li'}
          size="small"
          label={tag}
          // Wraps a long tag, which would otherwise be cut short
          sx={{ height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal' } }}
        />
      ))}
    </Stack>
  );
}
