"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  useFetchWhatsappStatusesQuery,
  useRecordWhatsappMessageMutation,
  WhatsappStatus,
} from "@/store/api/splits/whatsapp";
import { MessageCircle } from "lucide-react";
import { useCallback, useState } from "react";
import toast from "react-hot-toast";

/** One status request for a whole table page. Spread the result into WhatsappAction. */
export function useWhatsappStatuses(phoneNumbers: (string | undefined)[]) {
  const list = phoneNumbers.map((phoneNumber) => phoneNumber ?? "");
  const { data, isError } = useFetchWhatsappStatusesQuery(list, {
    skip: !list.length,
  });

  // Stable between renders so memoised table columns can depend on it
  return useCallback(
    (phoneNumber?: string) => ({
      status: data?.results.find(
        (result) => result.phoneNumber === (phoneNumber ?? ""),
      ),
      isError,
    }),
    [data, isError],
  );
}

interface WhatsappActionProps {
  name: string;
  status?: WhatsappStatus;
  isError?: boolean;
}

const iconClass = "cursor-pointer text-green-600 hover:text-green-700";

export function WhatsappAction({
  name,
  status,
  isError = false,
}: WhatsappActionProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [recordMessage, { isLoading }] = useRecordWhatsappMessageMutation();

  const whatsappNumber = status?.whatsappNumber;

  if (!whatsappNumber) {
    const reason = status
      ? "No valid WhatsApp number"
      : isError
        ? "Couldn't check WhatsApp. Refresh to try again"
        : "Checking WhatsApp number...";

    return (
      <button
        type="button"
        disabled
        title={reason}
        aria-label={reason}
        className="cursor-not-allowed"
      >
        <MessageCircle className="text-gray-300 dark:text-gray-600" />
      </button>
    );
  }

  const chatUrl = `https://wa.me/${whatsappNumber}`;

  if (status.messaged) {
    const label = `Open WhatsApp chat with ${name}`;

    return (
      <a
        href={chatUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={label}
        aria-label={label}
      >
        <MessageCircle className={iconClass} />
      </a>
    );
  }

  const text = message.trim();
  const label = `Send WhatsApp message to ${name}`;

  // The link itself opens WhatsApp, so popup blockers don't apply. This only saves the history.
  const handleSend = async () => {
    try {
      await recordMessage(status.phoneNumber).unwrap();
      toast.success("Opened in WhatsApp. Press send there to deliver it.");
      setOpen(false);
      setMessage("");
    } catch (error) {
      const detail = (error as { data?: { message?: string } }).data?.message;
      toast.error(
        `Couldn't save the message history${detail ? `: ${detail}` : ""}. Try again.`,
      );
    }
  };

  return (
    <>
      <button
        type="button"
        title={label}
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        <MessageCircle className={iconClass} />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>WhatsApp message to {name}</DialogTitle>
            <DialogDescription>
              To +{whatsappNumber}. WhatsApp opens with this text, and you press
              send there.
            </DialogDescription>
          </DialogHeader>

          <Textarea
            aria-label="Message"
            placeholder="Type your message"
            autoFocus
            className="min-h-28"
            maxLength={1000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            {text && !isLoading ? (
              <Button
                asChild
                className="bg-green-600 text-white hover:bg-green-700"
              >
                <a
                  href={`${chatUrl}?text=${encodeURIComponent(text)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleSend}
                >
                  Send via WhatsApp
                </a>
              </Button>
            ) : (
              <Button
                type="button"
                disabled
                className="bg-green-600 text-white"
              >
                {isLoading ? "Saving..." : "Send via WhatsApp"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
