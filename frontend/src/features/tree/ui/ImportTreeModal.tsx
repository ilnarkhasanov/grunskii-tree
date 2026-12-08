import { useRef, useState } from "react";
import {
  ActionIcon,
  Box,
  Button,
  Modal,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
} from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { DownloadSimpleIcon, XIcon } from "@phosphor-icons/react";
import { useNavigate } from "react-router-dom";

import { importTree } from "../api/importTree";
import styles from "./ImportTreeModal.module.css";

interface ImportTreeModalProps {
  opened: boolean;
  onClose: () => void;
}

const MAX_FILE_SIZE = 25 * 1024 * 1024;

export function ImportTreeModal({ opened, onClose }: ImportTreeModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const importMutation = useMutation({
    mutationFn: (selectedFile: File) => importTree(selectedFile),
    onSuccess: (result) => {
      setFile(null);
      setError(null);
      if (inputRef.current) inputRef.current.value = "";
      onClose();
      void navigate(`/trees/${result.tree.id}`);
    },
  });

  const closeModal = () => {
    setFile(null);
    setError(null);
    importMutation.reset();
    if (inputRef.current) inputRef.current.value = "";
    onClose();
  };

  const clearFile = () => {
    setFile(null);
    setError(null);
    importMutation.reset();
    if (inputRef.current) inputRef.current.value = "";
  };

  const selectFile = (selectedFile?: File) => {
    if (!selectedFile) return;

    const extension = selectedFile.name.split(".").pop()?.toLowerCase();
    if (extension !== "ged" && extension !== "gedcom") {
      setFile(null);
      setError("Выберите файл в формате .ged");
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null);
      setError("Размер файла не должен превышать 25 МБ");
      return;
    }

    setFile(selectedFile);
    setError(null);
    importMutation.reset();
  };

  return (
    <Modal
      opened={opened}
      onClose={closeModal}
      centered
      size={640}
      title={null}
      overlayProps={{ backgroundOpacity: 0.55, blur: 5 }}
      styles={{
        content: { borderRadius: 28 },
        close: { color: "#263b31" },
      }}
      classNames={{ body: styles.body }}
    >
      <Stack align="center" gap={0}>
        <ThemeIcon
          size={76}
          className={styles.icon}
          radius="50%"
          color="#315c46"
          variant="filled"
          style={{ backgroundColor: "#e5ece3" }}
        >
          <DownloadSimpleIcon size={32} color="#315c46" />
        </ThemeIcon>

        <Text
          mt={{ base: 22, sm: 32 }}
          fz={12}
          fw={700}
          c="#789181"
          style={{ letterSpacing: "0.24em" }}
        >
          ИМПОРТ ДЕРЕВА
        </Text>

        <Title
          order={2}
          mt={{ base: 14, sm: 20 }}
          ta="center"
          c="#263b31"
          fz={{ base: 29, sm: 38 }}
          lh={1.08}
          fw={500}
          style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
        >
          Продолжите семейную
          <br />
          историю
        </Title>

        <Text
          mt={{ base: 12, sm: 16 }}
          maw={490}
          ta="center"
          c="#7d847f"
          fz={{ base: 14, sm: 16 }}
          lh={1.45}
        >
          Загрузите текстовый файл GEDCOM. Имена, даты, связи и заметки
          появятся в дереве автоматически.
        </Text>

        <Box
          mt={{ base: 20, sm: 28 }}
          w="100%"
          pos="relative"
        >
          <Box
            component="button"
            type="button"
            w="100%"
            h={{ base: 132, sm: 146 }}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              selectFile(event.dataTransfer.files[0]);
            }}
            style={{
              border: "1.5px dashed #91a997",
              borderRadius: 16,
              background: "#fcfbf7",
              color: "#315c46",
              cursor: "pointer",
            }}
          >
            <Stack gap={8} align="center">
              <Text fw={700} fz={16} c="#315c46">
                {file ? file.name : "Выберите файл .ged"}
              </Text>
              <Text fz={13} c="#9a9f9b">
                {file ? "Файл выбран" : "или перетащите его сюда · до 25 МБ"}
              </Text>
              {error && (
                <Text fz={13} c="red">
                  {error}
                </Text>
              )}
            </Stack>
          </Box>

          {file && (
            <Tooltip
              label="Удалить файл"
              position="bottom"
              withArrow
              color="#263b31"
              openDelay={250}
            >
              <ActionIcon
                type="button"
                aria-label="Удалить выбранный файл"
                variant="subtle"
                radius="xl"
                pos="absolute"
                top={12}
                right={12}
                c="#315c46"
                onClick={clearFile}
                styles={{
                  root: {
                    "&:hover": { backgroundColor: "#e5ece3" },
                  },
                }}
              >
                <XIcon size={18} />
              </ActionIcon>
            </Tooltip>
          )}
        </Box>

        <input
          ref={inputRef}
          type="file"
          accept=".ged,.gedcom,text/plain"
          hidden
          onChange={(event) => selectFile(event.target.files?.[0])}
        />

        {file && (
          <Button
            mt={{ base: 18, sm: 22 }}
            fullWidth
            size="md"
            radius="md"
            loading={importMutation.isPending}
            onClick={() => importMutation.mutate(file)}
            styles={{
              root: {
                backgroundColor: "#214f40",
                color: "#ffffff",
                "&:hover": { backgroundColor: "#193e32" },
              },
            }}
          >
            Импортировать дерево
          </Button>
        )}

        {importMutation.isError && (
          <Text mt="sm" fz={13} c="red" ta="center">
            {importMutation.error instanceof Error
              ? importMutation.error.message
              : "Не удалось импортировать дерево"}
          </Text>
        )}
      </Stack>
    </Modal>
  );
}
