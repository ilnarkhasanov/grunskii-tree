import {
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Group,
  Paper,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconChevronDown,
  IconChevronRight,
  IconDots,
} from "@tabler/icons-react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import type { PersonFlowNode } from "../lib/adaptTreeGraph";

const handleStyle = {
  width: 1,
  height: 1,
  minWidth: 1,
  minHeight: 1,
  border: 0,
  opacity: 0,
};

const avatarColor = {
  male: "#476f5e",
  female: "#b97860",
  unknown: "#9b9b99",
} as const;

export function PersonNode({ data, selected }: NodeProps<PersonFlowNode>) {
  const sex = data.person.sex ?? "unknown";
  const isDeceased = data.person.life_status === "deceased";
  const resolvedAvatarColor = isDeceased
    ? "#9b9c9b"
    : data.initials === "?"
      ? "#b19e7f"
      : avatarColor[sex];

  return (
    <>
      <Handle type="target" position={Position.Top} style={handleStyle} />
      <Paper
        withBorder
        radius={14}
        px={18}
        py={16}
        w={280}
        h={128}
        bg={isDeceased ? "#f1f1ee" : "white"}
        bd={
          selected
            ? "3px solid var(--mantine-color-forest-7)"
            : data.isRelationshipHighlighted
              ? "2px solid #806579"
              : data.isSessionPerson
                ? "2px solid var(--mantine-color-forest-6)"
                : isDeceased
                  ? "1px solid #c8cbc7"
                  : "1px solid #d8d5ca"
        }
        style={{
          position: "relative",
          cursor: "pointer",
          boxShadow: selected
            ? "0 0 0 4px #f8f6ef, 0 0 0 6px #91a596, 0 10px 24px rgba(55, 62, 54, 0.10)"
            : data.isRelationshipHighlighted
              ? "0 0 0 4px #f8f6ef, 0 0 0 6px #806579, 0 10px 24px rgba(80, 57, 75, 0.14)"
              : data.isSessionPerson
                ? "0 0 0 4px #f8f6ef, 0 0 0 6px #91a596, 0 10px 24px rgba(55, 62, 54, 0.10)"
                : isDeceased
                  ? "0 4px 14px rgba(55, 62, 54, 0.05)"
                  : "0 8px 22px rgba(55, 62, 54, 0.08)",
        }}
      >
        {data.onOpenDetails && (
          <Tooltip label="Подробная информация">
            <ActionIcon
              className="nodrag nopan"
              size={28}
              radius="xl"
              variant="subtle"
              color="gray"
              aria-label={`Подробная информация: ${data.fullName}`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                data.onOpenDetails?.(data.person);
              }}
              style={{
                position: "absolute",
                top: 8,
                right: 8,
                zIndex: 2,
                pointerEvents: "auto",
                touchAction: "manipulation",
              }}
            >
              <IconDots size={20} />
            </ActionIcon>
          </Tooltip>
        )}
        <Group wrap="nowrap" h="100%" gap="md">
          <Avatar
            src={data.person.photo_url}
            size={58}
            radius="xl"
            styles={{
              root: {
                backgroundColor: resolvedAvatarColor,
              },
              placeholder: {
                backgroundColor: resolvedAvatarColor,
                color: "white",
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontWeight: 700,
                fontSize: 20,
              },
            }}
          >
            {data.initials}
          </Avatar>
          <Box style={{ minWidth: 0, flex: 1, paddingRight: 22 }}>
            <Group gap={6} wrap="nowrap" align="flex-start">
              <Text
                fw={700}
                fz={16}
                lh={1.2}
                style={{
                  flex: 1,
                  color: isDeceased ? "#737874" : "#29372f",
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  whiteSpace: "normal",
                  overflowWrap: "break-word",
                }}
              >
                {data.fullName}
              </Text>
              {data.isSessionPerson && (
                <Badge size="xs" variant="light" color="forest">
                  Вы
                </Badge>
              )}
            </Group>
            <Text size="sm" c={isDeceased ? "#929692" : "#8b918c"} mt={4}>
              {data.lifeYears}
            </Text>
          </Box>
        </Group>
        {data.hasChildren && data.onToggleDescendants && (
          <Tooltip
            label={
              data.descendantsCollapsed
                ? "Развернуть потомков"
                : "Свернуть потомков"
            }
          >
            <ActionIcon
              className="nodrag nopan"
              size={32}
              radius="xl"
              variant="filled"
              color="forest"
              aria-label={
                data.descendantsCollapsed
                  ? "Развернуть потомков"
                  : "Свернуть потомков"
              }
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                data.onToggleDescendants?.(data.person.id);
              }}
              style={{
                position: "absolute",
                left: "50%",
                bottom: -13,
                transform: "translateX(-50%)",
                zIndex: 2,
                pointerEvents: "auto",
                touchAction: "manipulation",
              }}
            >
              {data.descendantsCollapsed ? (
                <IconChevronRight size={17} style={{ pointerEvents: "none" }} />
              ) : (
                <IconChevronDown size={17} style={{ pointerEvents: "none" }} />
              )}
            </ActionIcon>
          </Tooltip>
        )}
      </Paper>
      <Handle type="source" position={Position.Bottom} style={handleStyle} />
    </>
  );
}
