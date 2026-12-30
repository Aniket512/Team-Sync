import React, { useState } from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Input,
} from "@nextui-org/react";
import { MyButton } from "../ui/MyButton";
import { useAppDispatch } from "../../redux/hooks";
import { toast } from "react-toastify";
import { addTask, getTasks } from "../../api/urls";
import apiClient from "../../api/apiClient";
import { useParams } from "react-router-dom";
import { addNewTask } from "../../redux/slices/taskSlice";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { invalidateCache } from "../../api/cache";

export default function AddTask() {
  const { isOpen, onOpen, onOpenChange, onClose } = useDisclosure();
  const [taskName, setTaskName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useAppDispatch();
  const { projectId } = useParams();

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const body = {
      name: taskName,
      projectId,
    };
    apiClient
      .post(addTask(), body)
      .then((res) => {
        dispatch(addNewTask(res?.data));
        // Drop the cached task list so the next visit shows the new task.
        if (projectId) {
          invalidateCache(getTasks(projectId));
        }
        setTaskName("");
        onClose();
      })
      .catch((err) => {
        toast.error(getErrorMessage(err, "Failed to create task"));
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <>
      <MyButton onPress={onOpen} color="slate">
        Create New
      </MyButton>
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} placement="top-center">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1">
                Create New Task
              </ModalHeader>
              <ModalBody>
                <form onSubmit={handleCreate} id="task-form">
                  <Input
                    autoFocus
                    label="Title"
                    placeholder="Title of your task"
                    variant="bordered"
                    labelPlacement="outside"
                    isRequired
                    value={taskName}
                    onChange={(e) => setTaskName(e.target.value)}
                  />
                </form>
              </ModalBody>
              <ModalFooter>
                <MyButton color="danger" variant="flat" onPress={onClose}>
                  Close
                </MyButton>
                <MyButton
                  type="submit"
                  form="task-form"
                  color="slate"
                  isDisabled={submitting}
                >
                  Create
                </MyButton>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </>
  );
}
