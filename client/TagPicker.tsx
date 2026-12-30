import { Autocomplete, TextField } from '@mui/material';
import { tagsSchema } from '../shared/recipe.ts';
import { listTags } from './api.ts';
import { useLoad } from './useLoad.ts';

type Props = {
  tags: string[];
  /** Text typed but not yet added as a tag. */
  input: string;
  onChange: (tags: string[]) => void;
  onInputChange: (input: string) => void;
};

/** Suggests tags that other recipes use, and accepts new ones. */
export function TagPicker({ tags, input, onChange, onInputChange }: Props) {
  // If this fails there are no suggestions, but tags can still be typed
  const { data: suggestions } = useLoad(listTags);

  return (
    <Autocomplete
      multiple
      freeSolo
      filterSelectedOptions
      options={suggestions?.map(({ name }) => name) ?? []}
      value={tags}
      inputValue={input}
      onChange={(_event, value) => onChange(tidyTags(value))}
      onInputChange={(_event, value) => onInputChange(value)}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Tags"
          helperText="Optional, such as soup. Press Enter after each one"
        />
      )}
    />
  );
}

/** Drops blank tags, and converts the rest to the form they are saved in. */
export function tidyTags(tags: string[]): string[] {
  return tagsSchema.parse(tags.filter((tag) => tag.trim() !== ''));
}
