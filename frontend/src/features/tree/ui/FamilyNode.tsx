import { Box } from "@mantine/core";
import { Handle, Position } from "@xyflow/react";

const handleStyle = {
  width: 1,
  height: 1,
  minWidth: 1,
  minHeight: 1,
  border: 0,
  opacity: 0,
};

export function FamilyNode() {
  return (
    <Box w={12} h={12} bg="#aeb8ac" style={{ borderRadius: "50%" }}>
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
    </Box>
  );
}
