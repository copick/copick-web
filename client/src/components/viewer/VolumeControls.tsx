/**
 * Controls of the 3D view: whether it draws the volume rendering and the crosshair's slices (those of the 2D
 * panes shown), the volume's threshold, opacity and detail level, and how segmentations are drawn.
 */

import {
  Box,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Paper,
  Select,
  Slider,
  Typography,
} from "@mui/material";
import type { VolumeSettings } from "./useVolumeView";
import { useLayout, type SurfaceStyle } from "@/contexts/LayoutContext";

function Toggle({
  label,
  ariaLabel,
  checked,
  onChange,
  disabled,
  title,
}: {
  label: string;
  ariaLabel: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <FormControlLabel
      sx={{ mr: 0, ml: -0.5 }}
      disabled={disabled}
      title={title}
      control={
        <Checkbox
          size="small"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          sx={{
            p: 0.25,
            color: "grey.500",
            "&.Mui-checked": { color: "white" },
          }}
          slotProps={{ input: { "aria-label": ariaLabel } }}
        />
      }
      label={
        <Typography
          variant="caption"
          sx={{ color: disabled ? "grey.600" : "common.white" }}
        >
          {label}
        </Typography>
      }
    />
  );
}

interface VolumeControlsProps {
  settings: VolumeSettings;
  maxLod: number;
  onChange: (settings: VolumeSettings) => void;
}

export function VolumeControls({
  settings,
  maxLod,
  onChange,
}: VolumeControlsProps) {
  const lod = settings.lod ?? maxLod;
  const {
    surfaceStyle,
    setSurfaceStyle,
    volume3d,
    setVolume3d,
    planes3d,
    setPlanes3d,
    visible,
  } = useLayout();
  // The slices drawn in 3D are those of the 2D panes shown.
  const anyPlane = visible[0] || visible[1] || visible[2];
  return (
    <Paper
      elevation={3}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        px: 1.5,
        py: 0.5,
        bgcolor: "rgba(0, 0, 0, 0.7)",
        backdropFilter: "blur(4px)",
      }}
      aria-label="3D volume controls"
    >
      <Typography variant="caption" sx={{ color: "common.white" }}>
        3D
      </Typography>
      <Toggle
        label="Volume"
        ariaLabel="Show the volume rendering in 3D"
        checked={volume3d}
        onChange={setVolume3d}
      />
      <Toggle
        label="Slices"
        ariaLabel="Show the crosshair's slices in 3D"
        checked={planes3d}
        onChange={setPlanes3d}
        disabled={!anyPlane}
        title={
          anyPlane
            ? "Draw the slices of the XY, XZ and YZ panes shown"
            : "Show XY, XZ or YZ to draw its slice in 3D"
        }
      />
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
          }}
        >
          Threshold
        </Typography>
        <Slider
          size="small"
          sx={{ width: 80, color: "white" }}
          min={0}
          max={0.99}
          step={0.01}
          value={settings.threshold}
          disabled={!volume3d}
          onChange={(_, v) => onChange({ ...settings, threshold: v as number })}
          aria-label="3D density threshold"
        />
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
          }}
        >
          Opacity
        </Typography>
        <Slider
          size="small"
          sx={{ width: 80, color: "white" }}
          min={0.001}
          max={0.3}
          step={0.001}
          value={settings.opacity}
          disabled={!volume3d}
          onChange={(_, v) => onChange({ ...settings, opacity: v as number })}
          aria-label="3D opacity"
        />
      </Box>
      <Select
        size="small"
        variant="standard"
        value={lod}
        disabled={!volume3d}
        onChange={(e) => onChange({ ...settings, lod: Number(e.target.value) })}
        sx={{ color: "common.white", fontSize: 12 }}
        aria-label="3D detail"
      >
        {Array.from({ length: maxLod + 1 }, (_, i) => (
          <MenuItem key={i} value={i} sx={{ fontSize: 12 }}>
            Level {i}
            {i === maxLod ? " · coarsest" : ""}
            {i === 0 ? " · finest" : ""}
          </MenuItem>
        ))}
      </Select>
      <Select
        size="small"
        variant="standard"
        value={surfaceStyle}
        onChange={(e) => setSurfaceStyle(e.target.value as SurfaceStyle)}
        renderValue={(v) => (v === "mesh" ? "Segs · mesh" : "Segs · points")}
        sx={{ color: "common.white", fontSize: 12 }}
        aria-label="Segmentations in 3D"
      >
        <MenuItem value="mesh" sx={{ fontSize: 12 }}>
          Segmentations as smoothed surfaces
        </MenuItem>
        <MenuItem value="points" sx={{ fontSize: 12 }}>
          Segmentations as boundary voxels
        </MenuItem>
      </Select>
    </Paper>
  );
}
