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
import { useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { getInvitations } from "../../api/urls";
import apiClient from "../../api/apiClient";
import { getErrorMessage } from "../../utils/getErrorMessage";

export default function InviteMember() {
  const { isOpen, onOpen, onOpenChange, onClose } = useDisclosure();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { projectId } = useParams();

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const body = {
      projectId,
      email,
    };
    apiClient
      .post(getInvitations(), body)
      .then(() => {
        toast.success("Invitation sent successfully");
        setEmail("");
        onClose();
      })
      .catch((err) => {
        toast.error(getErrorMessage(err, "Failed to send invitation"));
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <>
      <MyButton onPress={onOpen} color="slate">
        + Invite
      </MyButton>
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} placement="top-center">
        <ModalContent>
          <ModalHeader className="flex flex-col gap-1">
            Invite Team Member
          </ModalHeader>
          <ModalBody>
            <form onSubmit={handleCreate} id="invite-form">
              <Input
                autoFocus
                label="Email"
                type="email"
                variant="bordered"
                labelPlacement="outside"
                isRequired
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </form>
          </ModalBody>
          <ModalFooter>
            <MyButton
              type="submit"
              form="invite-form"
              color="slate"
              isDisabled={submitting}
            >
              Invite
            </MyButton>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
