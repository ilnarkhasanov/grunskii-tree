import {
  ActionIcon,
  AppShell,
  Avatar,
  Box,
  Button,
  Group,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  DownloadSimpleIcon,
  ExportIcon,
  HeartIcon,
  QuestionMarkIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import { IconQuestionMark } from "@tabler/icons-react";
import { Navigate, Route, Routes, useMatch } from "react-router-dom";

import { apiConfig } from "../api/config";
import { useTreeGraph } from "../features/tree/api/useTreeGraph";
import { getFullName, getInitials } from "../features/tree/lib/personFormat";
import { TreePage } from "../features/tree/ui/TreePage";
import { ImportTreeModal } from "../features/tree/ui/ImportTreeModal";
import styles from "./App.module.css";

function SessionPersonAvatar() {
  const treeRoute = useMatch("/trees/:treeId");
  const treeQuery = useTreeGraph(treeRoute?.params.treeId);
  const sessionPerson = treeQuery.data?.people.find(
    (person) => person.id === treeQuery.data.tree.session_person_id,
  );

  if (!sessionPerson) return null;

  return (
    <Tooltip label={getFullName(sessionPerson)}>
      <Avatar
        src={sessionPerson.photo_url || undefined}
        alt={getFullName(sessionPerson)}
        size="var(--mobile-header-control-size)"
        color="forest"
      >
        {getInitials(sessionPerson)}
      </Avatar>
    </Tooltip>
  );
}

export function App() {
  const [importOpened, importModal] = useDisclosure(false);

  return (
    <>
      <AppShell
        className={styles.shell}
        header={{ height: 76 }}
        padding={0}
        h="100dvh"
      >
      <AppShell.Header px={{ base: "sm", sm: "lg" }}>
        <Group h="100%" justify="space-between" wrap="nowrap">
          <Group gap={40} wrap="nowrap">
            <Group gap="var(--mobile-brand-gap)" wrap="nowrap">
              <Box
                w="var(--mobile-brand-logo-size)"
                h="var(--mobile-brand-logo-size)"
                bd="1px solid #789181"
                style={{
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  color: "#315c46",
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  fontSize: 22,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                Г
              </Box>
              <Title
                order={2}
                fz="var(--mobile-brand-font-size)"
                c="#294a3b"
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  whiteSpace: "nowrap",
                }}
              >
                Грунское дерево
              </Title>
            </Group>

            <Group gap="xs" wrap="nowrap" visibleFrom="sm">
              <Button
                variant="light"
                radius="md"
                styles={{
                  root: {
                    backgroundColor: "#e4ebe5",
                    color: "#214f40",
                    "&:hover": {
                      backgroundColor: "#d8e4da",
                      color: "#214f40",
                    },
                  },
                }}
              >
                Дерево
              </Button>
              <Button
                variant="subtle"
                radius="md"
                className={styles.navLink}
                leftSection={<HeartIcon size={18} />}
                styles={{
                  root: {
                    color: "#68736c",
                    "&:hover": {
                      backgroundColor: "#e4ebe5",
                      color: "#214f40",
                    },
                  },
                }}
              >
                Истории
              </Button>
              <Button
                component="a"
                href="https://t.me/lexa_hacker"
                target="_blank"
                rel="noreferrer"
                variant="subtle"
                radius="md"
                className={styles.navLink}
                leftSection={<IconQuestionMark size={18} />}
                styles={{
                  root: {
                    color: "#68736c",
                    "&:hover": {
                      backgroundColor: "#e4ebe5",
                      color: "#214f40",
                    },
                  },
                }}
              >
                Помощь
              </Button>
            </Group>
          </Group>

          <Group gap="var(--mobile-header-actions-gap)" wrap="nowrap">
            <ActionIcon
              variant="outline"
              size="var(--mobile-header-control-size)"
              radius="md"
              hiddenFrom="sm"
              aria-label="Импортировать дерево"
              onClick={importModal.open}
              styles={{
                root: { borderColor: "#d2d8d3", color: "#263b31" },
              }}
            >
              <DownloadSimpleIcon size={20} />
            </ActionIcon>
            <ActionIcon
              size="var(--mobile-header-control-size)"
              radius="md"
              hiddenFrom="sm"
              aria-label="Экспортировать дерево"
              styles={{
                root: { backgroundColor: "#214f40", color: "#ffffff" },
              }}
            >
              <ExportIcon size={20} />
            </ActionIcon>
            <Button
              variant="outline"
              radius="md"
              leftSection={<DownloadSimpleIcon size={20} />}
              visibleFrom="sm"
              onClick={importModal.open}
              styles={{
                root: {
                  borderColor: "#d2d8d3",
                  color: "#263b31",
                  "&:hover": { backgroundColor: "#f2f7f4" },
                },
              }}
            >
              Импорт
            </Button>
            <Button
              radius="md"
              leftSection={<ExportIcon size={20} />}
              visibleFrom="sm"
              styles={{
                root: {
                  backgroundColor: "#214f40",
                  color: "#ffffff",
                  "&:hover": { backgroundColor: "#193e32" },
                },
              }}
            >
              Экспорт
            </Button>
            <SessionPersonAvatar />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Main h="100dvh">
        <Routes>
          <Route
            path="/"
            element={
              <Navigate to={`/trees/${apiConfig.defaultTreeId}`} replace />
            }
          />
          <Route path="/trees/:treeId" element={<TreePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell.Main>
      </AppShell>

      <Box
        hiddenFrom="sm"
        pos="fixed"
        left={12}
        right={12}
        bottom={12}
        bg="white"
        style={{ borderRadius: 28, zIndex: 100, boxShadow: "0 6px 24px #294a3b1a" }}
        px="md"
        py={10}
      >
        <Group grow align="center">
          <UnstyledButton aria-label="Дерево">
            <Stack align="center" gap={3} c="#214f40">
              <TreeStructureIcon size={23} />
              <Text fz={11}>Дерево</Text>
            </Stack>
          </UnstyledButton>
          <UnstyledButton aria-label="Истории">
            <Stack align="center" gap={3} c="#7d847f">
              <HeartIcon size={23} />
              <Text fz={11}>Истории</Text>
            </Stack>
          </UnstyledButton>
          <UnstyledButton
            component="a"
            href="https://t.me/lexa_hacker"
            target="_blank"
            rel="noreferrer"
            aria-label="Помощь"
          >
            <Stack align="center" gap={3} c="#7d847f">
              <QuestionMarkIcon size={23} />
              <Text fz={11}>Помощь</Text>
            </Stack>
          </UnstyledButton>
        </Group>
      </Box>

      <ImportTreeModal opened={importOpened} onClose={importModal.close} />
    </>
  );
}
