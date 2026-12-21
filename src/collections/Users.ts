import { AuthenticationError } from 'payload'
import type { CollectionConfig } from 'payload'
import { isAdmin, isAdminField, isAdminOrSelf, isStaff } from '@/access'
import { secureCookies } from '@/lib/origins'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Потребител', plural: 'Потребители' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'email',
    defaultColumns: ['email', 'name', 'role'],
  },
  auth: {
    // The auth cookie lives as long as the token: 8 hours, well under the 12-month cookie cap.
    tokenExpiration: 60 * 60 * 8,
    // Over HTTPS only where the site is on HTTPS (M2). «Lax», not «Strict»: Strict would drop the
    // session on the link in the office's inquiry e-mail, the admin's main way in.
    cookies: { secure: secureCookies(), sameSite: 'Lax' },
  },
  access: {
    admin: isStaff,
    create: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
    delete: isAdmin,
  },
  hooks: {
    // A locked account answers as a wrong password does (security audit M7): «This user is
    // locked» told anyone trying addresses which ones have an account. The lock itself holds.
    afterError: [
      ({ error, req }) =>
        error.name === 'LockedAuth'
          ? {
              status: 401,
              response: { errors: [{ message: new AuthenticationError(req.t).message }] },
            }
          : undefined,
    ],
    beforeChange: [
      // The first account, made at /admin/create-first-user, is the admin.
      async ({ data, operation, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          if (totalDocs === 0) data.role = 'admin'
        }
        return data
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', label: 'Име' },
    {
      // Hidden at /admin/create-first-user, where nobody is logged in: the hook above makes that
      // account the admin whatever the field says. The condition sits on a row, not on the field,
      // so the column stays NOT NULL (Payload makes a conditional field nullable).
      type: 'row',
      admin: { condition: (_data, _siblingData, { user }) => Boolean(user) },
      fields: [
        {
          name: 'role',
          type: 'select',
          label: 'Роля',
          required: true,
          defaultValue: 'editor',
          saveToJWT: true,
          options: [
            { label: 'Администратор', value: 'admin' },
            { label: 'Редактор', value: 'editor' },
          ],
          access: { create: isAdminField, update: isAdminField },
        },
      ],
    },
  ],
}
