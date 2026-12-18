/**
 * Toolbar of the picks editor: tools (view / add / select / delete), the
 * active filament ID, undo / redo, the selection and saving.
 */

import {
  Box,
  ToggleButtonGroup,
  ToggleButton,
  Button,
  Chip,
  IconButton,
  TextField,
  Tooltip,
} from "@mui/material";
import PanToolIcon from "@mui/icons-material/PanTool";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutlined";
import HighlightAltIcon from "@mui/icons-material/HighlightAlt";
import DeleteIcon from "@mui/icons-material/Delete";
import SaveIcon from "@mui/icons-material/Save";
import CloseIcon from "@mui/icons-material/Close";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import { usePicking, type PickingTool } from "@/contexts/PickingContext";
import { useUpdatePicks } from "@/api/hooks";
import { rgbaToCss } from "@/utils/colorUtils";
import { instanceColor } from "@/utils/instanceColors";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = IS_MAC ? "⌘" : "Ctrl+";
const DELETE_KEY = IS_MAC ? "⌫" : "Del";
const DELETE_KEYS = IS_MAC ? "⌫" : "Delete or Backspace";

export function PickingToolbar() {
  const picking = usePicking();
  const {
    state,
    setTool,
    stopEditing,
    markSaved,
    deleteSelectedPoints,
    clearSelection,
    setActiveInstanceId,
  } = picking;
  const updatePicks = useUpdatePicks();

  const handleToolChange = (
    _: React.MouseEvent<HTMLElement>,
    tool: PickingTool | null,
  ) => {
    if (tool) {
      setTool(tool);
    }
  };

  const handleSave = async () => {
    if (!state.editingPicks) return;
    // Edits made while saving stay unsaved.
    const saving = state.localPoints;

    await updatePicks.mutateAsync({
      runName: state.editingPicks.runName,
      objectName: state.editingPicks.objectName,
      userId: state.editingPicks.userId,
      sessionId: state.editingPicks.sessionId,
      // Locations and transformations go back unchanged, so orientations and shifts survive.
      points: saving.map((p) => ({
        x: p.x,
        y: p.y,
        z: p.z,
        instance_id: p.instance_id,
        score: p.score,
        transformation: p.transformation ?? null,
      })),
    });

    markSaved(saving);
  };

  const handleCancel = () => {
    stopEditing();
  };

  if (!state.editingPicks) {
    return null; // Don't show toolbar when not editing
  }

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        p: 1,
        borderBottom: 1,
        borderColor: "divider",
        backgroundColor: "background.paper",
        flexWrap: "wrap",
      }}
    >
      {/* Current editing info */}
      <Chip
        label={`Editing: ${state.editingPicks.objectName}`}
        size="small"
        sx={{
          backgroundColor: rgbaToCss(state.editingPicks.color, 0.2),
          fontWeight: "bold",
        }}
      />

      {/* Tool selector */}
      <ToggleButtonGroup
        value={state.activeTool}
        exclusive
        onChange={handleToolChange}
        size="small"
      >
        <Tooltip title="View mode (pan/zoom)">
          <ToggleButton value="view">
            <PanToolIcon fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="Add point (click to place)">
          <ToggleButton value="add">
            <AddCircleOutlineIcon fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="Select points: click one, or drag a box (Shift adds to the selection, Alt-drag pans)">
          <ToggleButton value="select">
            <HighlightAltIcon fontSize="small" />
          </ToggleButton>
        </Tooltip>
        <Tooltip title="Delete point (click to remove)">
          <ToggleButton value="delete">
            <DeleteIcon fontSize="small" />
          </ToggleButton>
        </Tooltip>
      </ToggleButtonGroup>

      {/* Active filament: stamped as instance_id on new points */}
      {state.editingPicks.isFilament && (
        <Tooltip title="Filament ID given to new points (instance_id)">
          <TextField
            label="Active filament #"
            type="number"
            size="small"
            value={state.activeInstanceId}
            onChange={(e) => setActiveInstanceId(Number(e.target.value))}
            sx={{
              width: 140,
              "& input": {
                borderLeft: `6px solid ${rgbaToCss(
                  instanceColor(
                    state.activeInstanceId,
                    state.editingPicks.color,
                  ),
                )}`,
                pl: 1,
              },
            }}
            slotProps={{
              htmlInput: { min: 1, step: 1, "aria-label": "Active filament" },
            }}
          />
        </Tooltip>
      )}

      <Box>
        <Tooltip
          title={
            picking.undoLabel
              ? `Undo ${picking.undoLabel.toLowerCase()} (${MOD}Z)`
              : "Nothing to undo"
          }
        >
          <span>
            <IconButton
              size="small"
              aria-label="Undo"
              onClick={picking.undo}
              disabled={!picking.canUndo}
            >
              <UndoIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip
          title={
            picking.redoLabel
              ? `Redo ${picking.redoLabel.toLowerCase()} (${MOD}⇧Z)`
              : "Nothing to redo"
          }
        >
          <span>
            <IconButton
              size="small"
              aria-label="Redo"
              onClick={picking.redo}
              disabled={!picking.canRedo}
            >
              <RedoIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      </Box>

      {/* Point count */}
      <Chip
        label={`${state.localPoints.length} points`}
        size="small"
        variant="outlined"
      />

      {/* Selection: clear it, or delete its points */}
      {state.selectedPointIds.size > 0 && (
        <>
          {/* The chip's ✕ clears the selection (as Esc). */}
          <Chip
            label={`${state.selectedPointIds.size} selected`}
            size="small"
            color="primary"
            onDelete={clearSelection}
          />
          <Tooltip
            describeChild
            title={`Delete the selected points (${DELETE_KEYS}); undo brings them back`}
          >
            <Button
              startIcon={<DeleteIcon />}
              onClick={deleteSelectedPoints}
              size="small"
              color="error"
              variant="outlined"
            >
              Delete selected ({DELETE_KEY})
            </Button>
          </Tooltip>
        </>
      )}

      {/* Spacer */}
      <Box sx={{ flexGrow: 1 }} />

      {/* Unsaved changes indicator */}
      {state.hasUnsavedChanges && (
        <Chip label="Unsaved changes" size="small" color="warning" />
      )}

      {/* Save/Cancel buttons */}
      <Button
        startIcon={<SaveIcon />}
        onClick={handleSave}
        variant="contained"
        size="small"
        disabled={!state.hasUnsavedChanges || updatePicks.isPending}
      >
        {updatePicks.isPending ? "Saving..." : "Save"}
      </Button>
      <Button startIcon={<CloseIcon />} onClick={handleCancel} size="small">
        Cancel
      </Button>
    </Box>
  );
}
