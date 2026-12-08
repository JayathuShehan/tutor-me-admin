import { baseApi } from "../..";
import { Endpoints } from "../../endpoints";

export type WhatsappStatus = {
  phoneNumber: string;
  /** Digits with country code for wa.me, or null when the number can't be used */
  whatsappNumber: string | null;
  messaged: boolean;
};

export const WhatsappApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    fetchWhatsappStatuses: build.query<{ results: WhatsappStatus[] }, string[]>(
      {
        // POST so phone numbers stay out of URLs
        query: (phoneNumbers) => ({
          url: `${Endpoints.WhatsappMessages}/status`,
          method: "POST",
          body: { phoneNumbers },
        }),
        providesTags: ["WhatsappMessages"],
      },
    ),

    recordWhatsappMessage: build.mutation<void, string>({
      query: (phoneNumber) => ({
        url: Endpoints.WhatsappMessages,
        method: "POST",
        body: { phoneNumber },
      }),
      invalidatesTags: ["WhatsappMessages"],
    }),
  }),
});

export const {
  useFetchWhatsappStatusesQuery,
  useRecordWhatsappMessageMutation,
} = WhatsappApi;
