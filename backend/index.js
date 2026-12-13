import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, MCP_API_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !MCP_API_KEY) {
  throw new Error('Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or MCP_API_KEY');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const app = express();
app.use(cors({
  origin: [
    "http://localhost:5173",
    "https://vendorflow-zm6l.onrender.com"
  ]
}));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true, service: 'VendorFlow MCP', aiInsideApp: false }));

function auth(req, res, next) {
  const supplied = req.get('authorization') || '';
  if (supplied !== `Bearer ${MCP_API_KEY}`) {
    return res.status(401).json({ error: 'Unauthorized. Provide the configured Bearer token.' });
  }
  next();
}

function makeMcpServer() {
  const server = new McpServer({ name: 'vendorflow', version: '1.0.0' });

  server.tool(
    'add_vendor',
    'Create a vendor record in VendorFlow. Use ISO date YYYY-MM-DD for renewal_date. Status must be pending, approved, or rejected.',
    {
      name: z.string().min(1).describe('Vendor or company name'),
      category: z.string().optional().describe('Vendor category, e.g. Software or Consulting'),
      email: z.string().email().optional().describe('Vendor contact email'),
      contract_value: z.number().nonnegative().optional().describe('Contract value as a number'),
      currency: z.string().length(3).optional().describe('Currency code such as INR or USD'),
      renewal_date: z.string().optional().describe('Renewal date in YYYY-MM-DD format'),
      status: z.enum(['pending', 'approved', 'rejected']).optional(),
      notes: z.string().optional()
    },
    async (input) => {
      const row = {
        name: input.name,
        category: input.category || 'Other',
        email: input.email || null,
        contract_value: input.contract_value ?? 0,
        currency: (input.currency || 'INR').toUpperCase(),
        renewal_date: input.renewal_date || null,
        status: input.status || 'pending',
        notes: input.notes || null
      };
      const { data, error } = await supabase.from('vendors').insert(row).select().single();
      if (error) return { content: [{ type: 'text', text: `Could not add vendor: ${error.message}` }], isError: true };
      return { content: [{ type: 'text', text: `Vendor created successfully:\n${JSON.stringify(data, null, 2)}` }] };
    }
  );

  server.tool(
    'list_vendors',
    'List vendor records. Optionally filter by approval status or search by vendor name.',
    {
      status: z.enum(['pending', 'approved', 'rejected']).optional(),
      search: z.string().optional()
    },
    async ({ status, search }) => {
      let query = supabase.from('vendors').select('*').order('created_at', { ascending: false });
      if (status) query = query.eq('status', status);
      if (search) query = query.ilike('name', `%${search}%`);
      const { data, error } = await query;
      if (error) return { content: [{ type: 'text', text: `Could not list vendors: ${error.message}` }], isError: true };
      return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
    }
  );

  server.tool(
    'update_vendor',
    'Update an existing vendor. Identify it by exact current name. Only supplied fields are changed.',
    {
      current_name: z.string().min(1),
      name: z.string().optional(),
      category: z.string().optional(),
      email: z.string().email().nullable().optional(),
      contract_value: z.number().nonnegative().optional(),
      currency: z.string().length(3).optional(),
      renewal_date: z.string().nullable().optional(),
      status: z.enum(['pending', 'approved', 'rejected']).optional(),
      notes: z.string().nullable().optional()
    },
    async ({ current_name, ...changes }) => {
      const update = Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
      if (!Object.keys(update).length) {
        return { content: [{ type: 'text', text: 'No changes supplied.' }], isError: true };
      }
      update.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from('vendors').update(update).eq('name', current_name).select();
      if (error) return { content: [{ type: 'text', text: `Could not update vendor: ${error.message}` }], isError: true };
      if (!data?.length) return { content: [{ type: 'text', text: `No vendor found with name "${current_name}".` }], isError: true };
      return { content: [{ type: 'text', text: `Updated ${data.length} record(s):\n${JSON.stringify(data, null, 2)}` }] };
    }
  );

  server.tool(
    'delete_vendor',
    'Delete a vendor record by exact vendor name. Confirm with the user before deleting.',
    { name: z.string().min(1) },
    async ({ name }) => {
      const { data, error } = await supabase.from('vendors').delete().eq('name', name).select();
      if (error) return { content: [{ type: 'text', text: `Could not delete vendor: ${error.message}` }], isError: true };
      if (!data?.length) return { content: [{ type: 'text', text: `No vendor found with name "${name}".` }], isError: true };
      return { content: [{ type: 'text', text: `Deleted ${data.length} record(s) named "${name}".` }] };
    }
  );

  return server;
}

app.post('/mcp', auth, async (req, res) => {
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });
  const server = makeMcpServer();
  res.on('close', () => {
    transport.close();
    server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error('MCP request failed:', error);
    if (!res.headersSent) res.status(500).json({ error: 'MCP request failed' });
  }
});

app.get('/mcp', auth, async (req, res) => {
  res.status(405).send('Use POST for this stateless MCP endpoint.');
});
app.delete('/mcp', auth, async (req, res) => {
  res.status(405).send('This stateless MCP endpoint does not use sessions.');
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`VendorFlow MCP server listening on ${port}`));
