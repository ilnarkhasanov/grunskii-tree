import {
  ActionIcon,
  Avatar,
  Box,
  Divider,
  Drawer,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconX } from "@tabler/icons-react";

import {
  formatDate,
  getFullName,
  getInitials,
  getLifeYears,
} from "../lib/personFormat";
import type { Person } from "../model/types";

interface PersonDetailsDrawerProps {
  person: Person | null;
  opened: boolean;
  onClose: () => void;
}

const avatarColor = {
  male: "#476f5e",
  female: "#b97860",
  unknown: "#9b9b99",
} as const;

export function PersonDetailsDrawer({
  person,
  opened,
  onClose,
}: PersonDetailsDrawerProps) {
  const mobile = useMediaQuery("(max-width: 48em)");
  const sex = person?.sex ?? "unknown";
  const initials = person ? getInitials(person) : "?";
  const resolvedAvatarColor =
    person?.life_status === "deceased"
      ? "#9b9c9b"
      : initials === "?"
        ? "#b19e7f"
        : avatarColor[sex];

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position={mobile ? "bottom" : "right"}
      size={mobile ? "88%" : 380}
      withCloseButton={false}
      overlayProps={{ backgroundOpacity: 0.08, blur: 0 }}
      styles={{
        content: { borderLeft: mobile ? undefined : "1px solid #e1ded4" },
        body: { padding: 0, height: "100%" },
      }}
    >
      <Box pos="relative" px={mobile ? 24 : 38} pt={mobile ? 56 : 64}>
        <ActionIcon
          pos="absolute"
          top={20}
          right={20}
          variant="transparent"
          color="dark"
          size="lg"
          aria-label="Закрыть карточку"
          onClick={onClose}
        >
          <IconX size={30} stroke={1.5} />
        </ActionIcon>

        {person && (
          <Stack gap={32}>
            <Stack align="center" gap={8}>
              <Avatar
                src={person.photo_url}
                size={108}
                radius="50%"
                bd="8px solid #f3f0e9"
                styles={{
                  root: { backgroundColor: resolvedAvatarColor },
                  placeholder: {
                    backgroundColor: resolvedAvatarColor,
                    color: "white",
                    fontFamily: "Georgia, 'Times New Roman', serif",
                    fontWeight: 700,
                    fontSize: 34,
                  },
                }}
              >
                {initials}
              </Avatar>
              <Title
                order={2}
                ta="center"
                fw={500}
                fz={28}
                c="#29372f"
                mt={12}
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                {getFullName(person)}
              </Title>
              <Text c="#929690" fz={16}>
                {getLifeYears(person)}
              </Text>
            </Stack>

            <Divider color="#dfddd5" />

            <Stack gap={20}>
              <Title
                order={3}
                fz={20}
                c="#29372f"
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                Основное
              </Title>

              {person.birth_date && (
                <Group justify="space-between" wrap="nowrap" gap="xl">
                  <Text c="#929690" fz={16}>
                    Дата рождения
                  </Text>
                  <Text c="#29372f" fz={16}>
                    {formatDate(person.birth_date)}
                  </Text>
                </Group>
              )}

              {person.death_date && (
                <Group justify="space-between" wrap="nowrap" gap="xl">
                  <Text c="#929690" fz={16}>
                    Дата смерти
                  </Text>
                  <Text c="#29372f" fz={16}>
                    {formatDate(person.death_date)}
                  </Text>
                </Group>
              )}

              {!person.birth_date && !person.death_date && (
                <Text c="#929690" fz={16}>
                  Даты не указаны
                </Text>
              )}
            </Stack>

            {person.notes.trim() && (
              <>
                <Divider color="#dfddd5" />
                <Stack gap={14}>
                  <Title
                    order={3}
                    fz={20}
                    c="#29372f"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    Заметка
                  </Title>
                  <Text
                    c="#747872"
                    fz={16}
                    lh={1.6}
                    fs="italic"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    {person.notes}
                  </Text>
                </Stack>
              </>
            )}
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}
