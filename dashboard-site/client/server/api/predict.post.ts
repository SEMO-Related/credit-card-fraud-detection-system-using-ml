export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const body = await readBody(event)

  return await $fetch(`${config.public.fastApiBaseUrl}/predict/part4`, {
    method: 'POST',
    body,
  })
})